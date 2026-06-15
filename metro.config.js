const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Expo 56 enables package exports by default, which causes Metro to resolve
// Radix UI and lucide-react via their `import` condition → .mjs files.
// Metro then fails on internal relative .mjs sub-imports (e.g. ./icons/index.mjs).
// Disabling package exports makes Metro fall back to the `main` field (CJS .js)
// which it handles reliably.
config.resolver.unstable_enablePackageExports = false;

module.exports = withNativeWind(config, { input: './src/global.css' });
