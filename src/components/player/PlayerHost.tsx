/**
 * PlayerHost — the one and only <YoutubePlayer> instance for the whole app.
 *
 * Mounted once in the tabs layout so audio survives screen changes. It is
 * visually hidden (1×1, off to a corner, behind everything) — all UI is driven
 * by playerStore. We deliberately do NOT show YouTube's own chrome.
 *
 * The webview is kept mounted at all times; we only swap `videoId`.
 */

import { StyleSheet, View } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';

import { useYouTubePlayer } from '@/hooks/useYouTubePlayer';
import { usePlayerStore } from '@/store/playerStore';

/** YouTube requires at least a 200×200 viewport — we hide it off-screen. */
const PLAYER_SIZE = 200;

export function PlayerHost() {
  const { playerRef, videoId, play, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);

  if (!videoId) return null;

  return (
    <View style={styles.host} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <YoutubePlayer
        ref={playerRef}
        height={PLAYER_SIZE}
        width={PLAYER_SIZE}
        videoId={videoId}
        play={play}
        volume={volume}
        forceAndroidAutoplay
        onReady={onReady}
        onChangeState={onChangeState}
        onError={onError}
        webViewProps={{
          androidLayerType: 'hardware',
          allowsInlineMediaPlayback: true,
          mediaPlaybackRequiresUserAction: false,
        }}
        initialPlayerParams={{ controls: false, rel: false, preventFullScreen: true }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    bottom: -PLAYER_SIZE - 50,
    left: -PLAYER_SIZE - 50,
    opacity: 0,
    pointerEvents: 'none',
  },
});

export default PlayerHost;
