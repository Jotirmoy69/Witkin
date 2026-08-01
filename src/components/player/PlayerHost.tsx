/**
 * PlayerHost — the one and only <YoutubePlayer> instance for the whole app.
 *
 * Mounted once in the tabs layout so audio survives screen changes. It is
 * visually hidden — all UI is driven by playerStore. We deliberately do NOT
 * show YouTube's own chrome.
 *
 * IMPORTANT: The outer container must be fully opaque (opacity >= 0.99) so
 * Android does not throttle the WebView. We hide it by clipping a 200×200
 * player inside a 1×1 container with overflow:hidden, tucked behind all
 * other content via zIndex.
 */

import { StyleSheet, View } from 'react-native';
import { useCallback, useState } from 'react';
import YoutubePlayer from 'react-native-youtube-iframe';

import { useYouTubePlayer } from '@/hooks/useYouTubePlayer';
import { usePlayerStore } from '@/store/playerStore';

/** YouTube requires at least a 200×200 viewport. */
const PLAYER_SIZE = 200;

// Android delivers WebView.postMessage events on `document`, while this player
// package only listens on `window`. This bridge makes play/pause use the same
// reliable direct channel as timeline seeking.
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
  const { playerRef, videoId, play, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);
  const playbackNonce = usePlayerStore((s) => s.playbackNonce);
  const [readyNonce, setReadyNonce] = useState<number | null>(null);

  const handleReady = useCallback(() => {
    onReady();
    // The wrapper calls this callback immediately before it flips its own
    // ready flag. Defer our play update so the WebView can receive it.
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
    // Clip the 200×200 WebView into a 1×1 container — invisible but NOT
    // throttled by Android because opacity stays at 1.0.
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