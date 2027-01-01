const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Expo 56 enables package exports by default, which causes Metro to resolve
// Radix UI and lucide-react via their `import` condition → .mjs files.
// Metro then fails on internal relative .mjs sub-imports (e.g. ./icons/index.mjs).
// Disabling package exports makes Metro fall back to the `main` field (CJS .js)
// which it handles reliably.
config.resolver.unstable_enablePackageExports = false;

// Without this, `import X from './foo.svg'` returns a numeric asset reference
// (Metro's default svg loader), which React then tries to render as a component
// → "Element type is invalid: ... but got: number". The SVG transformer
// converts the file into a real React component at bundle time.
const { transformer, resolver } = config;
config.transformer = {
  ...transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer/expo'),
};
config.resolver = {
  ...resolver,
  assetExts: resolver.assetExts.filter((ext) => ext !== 'svg'),
  sourceExts: [...resolver.sourceExts, 'svg'],
};

// expo-file-system has no web version; the Windows app brings its own.
const FILE_SYSTEM = path.join(__dirname, 'src/desktop/fileSystem.ts');
config.resolver.resolveRequest = (context, name, platform) => {
  if (platform === 'web' && name === 'expo-file-system') return { type: 'sourceFile', filePath: FILE_SYSTEM };
  // An extra of @rntp/player for streaming formats this app does not use.
  if (platform === 'web' && name.startsWith('shaka-player')) return { type: 'empty' };
  return context.resolveRequest(context, name, platform);
};

module.exports = withNativeWind(config, { input: './src/global.css' });
