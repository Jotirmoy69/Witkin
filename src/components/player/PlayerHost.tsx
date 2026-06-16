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

export function PlayerHost() {
  const { playerRef, videoId, play, onReady, onChangeState, onError } = useYouTubePlayer();
  const volume = usePlayerStore((s) => s.volume);

  if (!videoId) return null;

  return (
    <View style={styles.host} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <YoutubePlayer
        ref={playerRef}
        height={1}
        width={1}
        videoId={videoId}
        play={play}
        volume={volume}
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
    width: 1,
    height: 1,
    bottom: 0,
    left: 0,
    opacity: 0,
    pointerEvents: 'none',
  },
});

export default PlayerHost;
