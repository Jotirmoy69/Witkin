/**
 * Artwork — the song's cover when "Toggle Poster" is on, otherwise the Witkin "vinyl" record disk, a pixel-faithful reproduction of the
 * Figma `Music Disk` component (assets/Music Disk.svg). Every song, album, and
 * playlist renders as this stylized record instead of a cover image.
 *
 * Geometry is transcribed from the 106×106 Figma SVG (dark body, off-white centre
 * label, spindle hole, and four "comet" groove arcs) and scaled to any `size`.
 *
 *  - tone="dark"  (default) → dark body + cream label/grooves. For LIGHT surfaces
 *    (song rows, cards, Home/Library/Now-Playing disks).
 *  - tone="light"           → cream body + dark label/grooves. For DARK surfaces
 *    (the charcoal mini-player).
 *
 * The vinyl is also shown when there is no `uri` or the cover fails to load.
 */

import { Image } from 'expo-image';
import { memo, useId, useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Image as SvgImage, Path } from 'react-native-svg';

import { ROUND_FIT, squirclePath } from '@/components/ui/Squircle';
import { colors } from '@/design/tokens';
import { useStudioStore } from '@/store/studioStore';

export type ArtworkTone = 'dark' | 'light';

export interface ArtworkProps {
  uri?: string;
  size: number;
  /** Corner radius of the cover; the vinyl disk is always circular. */
  radius?: number;
  /** Surface the disk sits on. 'dark' = dark vinyl (default); 'light' = cream vinyl. */
  tone?: ArtworkTone;
  /** Android: exact continuous corners, whatever the size. Large covers get them unless this is false, as in lists. */
  exact?: boolean;
}

/** Four "comet" groove arcs, transcribed verbatim from the 106×106 Figma SVG. One path, as each is a native view. */
const COMETS = [
  'M37.5909 91.3052C42.8725 93.4818 47.8531 94.6021 53.5699 94.6021C38.8777 94.0607 25.0017 81.0671 25.0017 81.0671C25.0017 81.0671 11.942 68.615 11.3978 51.2903C11.3978 56.978 11.8436 62.6101 14.0313 67.865C16.219 73.1198 19.4256 77.8945 23.468 81.9163C27.5103 85.9382 32.3093 89.1285 37.5909 91.3052Z',
  'M72.8902 17.4421C68.0714 14.3741 63.364 12.3989 57.7356 11.3977C72.1059 14.5038 83.4919 29.7266 83.4919 29.7266C83.4919 29.7266 94.1691 44.2734 91.6708 61.4257C92.6669 55.8258 93.2143 50.2027 91.9807 44.646C90.747 39.0892 88.4262 33.8268 85.1507 29.1591C81.8751 24.4915 77.709 20.51 72.8902 17.4421Z',
  'M38.646 79.8954C42.0719 81.3274 45.3026 82.0644 49.0107 82.0644C39.4806 81.7083 30.48 73.1599 30.48 73.1599C30.48 73.1599 22.0088 64.9677 21.6559 53.5698C21.6559 57.3118 21.945 61.0171 23.3641 64.4742C24.7832 67.9314 26.8631 71.0726 29.4852 73.7186C32.1072 76.3645 35.2201 78.4634 38.646 79.8954Z',
  'M68.3847 27.8861C65.2625 25.8762 62.2108 24.5848 58.56 23.9354C67.8804 25.9551 75.2448 35.9476 75.2448 35.9476C75.2448 35.9476 82.1504 45.4968 80.5018 56.7803C81.1572 53.0961 81.5214 49.3974 80.7297 45.7452C79.938 42.093 78.4403 38.6361 76.3222 35.5718C74.204 32.5075 71.5068 29.8959 68.3847 27.8861Z',
].join(' ');

/** From this size on, Android covers get real continuous corners too. */
const LARGE_COVER = 180;

/** True when a cover, not the vinyl, is what `Artwork` will draw for `uri`. */
export function useShowsPoster(uri?: string) {
  return useStudioStore((s) => s.settings.showPoster) && !!uri;
}

export const Artwork = memo(function Artwork({ size, tone = 'dark', uri, radius, exact }: ArtworkProps) {
  const showsPoster = useShowsPoster(uri);
  const [failedUri, setFailedUri] = useState<string>();
  const body = tone === 'dark' ? colors.vinylBody : colors.vinylLabel;
  const label = tone === 'dark' ? colors.vinylLabel : colors.vinylBody;
  const comet = tone === 'dark' ? colors.vinylLabel : colors.vinylBody;
  const hole = tone === 'dark' ? colors.vinylBody : '#d9d9d9';

  if (showsPoster && uri && uri !== failedUri) {
    return <Cover exact={exact} uri={uri} size={size} radius={radius ?? size * 0.26} placeholder={body} onError={() => setFailedUri(uri)} />;
  }

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 106 106" fill="none">
        {/* Disk body */}
        <Circle cx={53} cy={53} r={53} fill={body} />
        {/* Centre label */}
        <Circle cx={52.4301} cy={53.5699} r={19.3763} fill={label} />
        {/* Comet grooves */}
        <Path d={COMETS} fill={comet} />
        {/* Spindle hole */}
        <Circle cx={52.4301} cy={53.5698} r={3.41935} fill={hole} />
      </Svg>
    </View>
  );
});

interface CoverProps {
  uri: string;
  size: number;
  radius: number;
  placeholder: string;
  exact?: boolean;
  onError: () => void;
}

/**
 * A cover with continuous corners. iOS clips that way itself. Android rounds the
 * image on the GPU with the closest circular corner; only a large cover, of which
 * a screen has one, is worth the SVG copy that `LargeCover` draws.
 */
function Cover({ uri, size, radius, placeholder, exact, onError }: CoverProps) {
  const android = Platform.OS === 'android';
  const circle = radius >= size / 2;
  if (android && !circle && radius > 0 && (exact ?? size >= LARGE_COVER)) {
    return <LargeCover uri={uri} size={size} radius={radius} placeholder={placeholder} onError={onError} />;
  }
  return (
    <Image
      source={{ uri }}
      contentFit="cover"
      cachePolicy="memory-disk"
      onError={onError}
      style={{
        width: size,
        height: size,
        borderRadius: android && !circle ? radius * ROUND_FIT : radius,
        backgroundColor: placeholder,
        ...({ borderCurve: 'continuous' } as object),
      }}
    />
  );
}

/** Where each large cover is on disk, so opening one again skips the search. */
const files = new Map<string, string>();

/**
 * Android: the cached file is drawn again inside an SVG clip; the plain image
 * stays on screen until that copy has loaded, so a cover can never go missing.
 */
function LargeCover({ uri, size, radius, placeholder, onError }: CoverProps) {
  const id = useId();
  const [cached, setCached] = useState(() => ({ uri, file: files.get(uri) }));
  const [drawn, setDrawn] = useState<string>();
  const file = cached.uri === uri ? cached.file : undefined;
  const path = squirclePath(size, size, { topLeft: radius, topRight: radius, bottomLeft: radius, bottomRight: radius });

  const findCached = () => {
    if (file) return;
    void Image.getCachePathAsync(uri).then((found) => {
      if (!found) return;
      const local = found.startsWith('file://') ? found : `file://${found}`;
      files.set(uri, local);
      setCached({ uri, file: local });
    });
  };

  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={{ uri }}
        contentFit="cover"
        cachePolicy="memory-disk"
        onLoad={findCached}
        onError={onError}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: placeholder,
          opacity: file && drawn === file ? 0 : 1,
        }}
      />
      {file ? (
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Defs>
            <ClipPath id={id}>
              <Path d={path} />
            </ClipPath>
          </Defs>
          <SvgImage
            href={{ uri: file }}
            width={size}
            height={size}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${id})`}
            onLoad={() => setDrawn(file)}
          />
        </Svg>
      ) : null}
    </View>
  );
}

/** Named alias — some call sites refer to the disk explicitly. */
export const Vinyl = Artwork;

export default Artwork;
