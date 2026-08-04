/**
 * PlayerHost - chooses local Expo Audio playback for downloaded files, otherwise
 * keeps the hidden YouTube player used by the rest of the app.
 */

import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { StyleSheet, View } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import YoutubePlayer from 'react-native-youtube-iframe';

import { useYouTubePlayer } from '@/hooks/useYouTubePlayer';
import { useListeningStore } from '@/store/listeningStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';
import type { Song } from '@/types';

/** YouTube requires at least a 200x200 viewport. */
const PLAYER_SIZE = 200;

function setPlayerVolume(player: { volume: number }, nextVolume: number) {
  player.volume = nextVolume;
}

const ANDROID_COMMAND_BRIDGE = `
  (function () {
    document.addEventListener('message', function (event) {
      try {
        var command = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!command || typeof player === 'undefined' || !player) return;
        if (command.eventName === 'playVideo') player.playVideo();
        if (command.eventName === 'pauseVideo') player.pauseVideo();
      } catch (error) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ eventType: 'playerBridgeError', data: String(error) }));
      }
    });
  })();
  true;
`;

export function PlayerHost() {
  const currentSong = usePlayerStore((s) => s.currentSong());
  const nativeSource = currentSong?.localUri ?? currentSong?.audioUrl;
  if (nativeSource && currentSong) return <NativeAudioPlayerHost song={currentSong} sourceUri={nativeSource} />;
  return <YouTubePlayerHost />;
}

function NativeAudioPlayerHost({ song, sourceUri }: { song: Song; sourceUri: string }) {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const pendingPlay = usePlayerStore((s) => s.pendingPlay);
  const playbackNonce = usePlayerStore((s) => s.playbackNonce);
  const volume = usePlayerStore((s) => s.volume);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const seekToken = usePlayerStore((s) => s.seekToken);
  const seekTarget = usePlayerStore((s) => s.seekTarget);
  const setPosition = usePlayerStore((s) => s.setPosition);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setBuffering = usePlayerStore((s) => s.setBuffering);
  const confirmPlay = usePlayerStore((s) => s.confirmPlay);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const handleTrackEnd = usePlayerStore((s) => s.handleTrackEnd);
  const lastSeekToken = useRef(seekToken);
  const endedNonce = useRef(0);
  const errorNonce = useRef(0);

  useEffect(() => {
    player.replace({ uri: sourceUri, name: song.title });
    setPlayerVolume(player, volume / 100);
    player.setPlaybackRate(playbackRate);
    setPosition(0);
    setDuration(song.durationSeconds ?? 0);
    setBuffering(true);
    if (pendingPlay || isPlaying) player.play();
  }, [isPlaying, pendingPlay, playbackNonce, playbackRate, player, setBuffering, setDuration, setPosition, song, sourceUri, volume]);

  useEffect(() => {
    setPlayerVolume(player, volume / 100);
  }, [player, volume]);

  useEffect(() => {
    player.setPlaybackRate(playbackRate);
  }, [player, playbackRate]);

  useEffect(() => {
    if (pendingPlay || isPlaying) {
      player.play();
    } else {
      player.pause();
    }
  }, [isPlaying, pendingPlay, player]);

  useEffect(() => {
    if (seekToken === lastSeekToken.current) return;
    lastSeekToken.current = seekToken;
    void player.seekTo(seekTarget);
  }, [player, seekTarget, seekToken]);

  useEffect(() => {
    setPosition(status.currentTime);
    if (status.duration > 0) setDuration(status.duration);
    setBuffering(status.isBuffering || (pendingPlay && !status.playing));

    if (status.playing && pendingPlay) {
      toast.dismiss();
      confirmPlay();
    } else if (status.playing && !isPlaying) {
      setIsPlaying(true);
    }

    if (status.didJustFinish && endedNonce.current !== playbackNonce) {
      endedNonce.current = playbackNonce;
      handleTrackEnd();
    }

    if (status.error && errorNonce.current !== playbackNonce) {
      errorNonce.current = playbackNonce;
      toast.error('This song could not be played.');
      handleTrackEnd();
    }
  }, [confirmPlay, handleTrackEnd, isPlaying, pendingPlay, playbackNonce, setBuffering, setDuration, setIsPlaying, setPosition, status]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => useListeningStore.getState().addSeconds(1), 1000);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return null;
}

function YouTubePlayerHost() {
  const { playerRef, videoId, play, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);
  const playbackNonce = usePlayerStore((s) => s.playbackNonce);
  const [readyNonce, setReadyNonce] = useState<number | null>(null);

  const handleReady = useCallback(() => {
    onReady();
    setTimeout(() => setReadyNonce(playbackNonce), 0);
  }, [onReady, playbackNonce]);

  if (!videoId) return null;

  return (
    <View style={styles.host} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <YoutubePlayer
        key={`${videoId}-${playbackNonce}`}
        ref={playerRef}
        height={PLAYER_SIZE}
        width={PLAYER_SIZE}
        videoId={videoId}
        play={play && readyNonce === playbackNonce}
        volume={volume}
        forceAndroidAutoplay
        onReady={handleReady}
        onChangeState={onChangeState}
        onError={onError}
        webViewStyle={{ opacity: 0.99 }}
        webViewProps={{
          androidLayerType: 'hardware',
          allowsInlineMediaPlayback: true,
          mediaPlaybackRequiresUserAction: false,
          injectedJavaScriptBeforeContentLoaded: ANDROID_COMMAND_BRIDGE,
        }}
        initialPlayerParams={{ controls: false, rel: false, preventFullScreen: true }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    bottom: 0,
    left: 0,
    zIndex: -1,
    opacity: 1,
    pointerEvents: 'none',
  },
});

export default PlayerHost;