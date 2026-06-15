module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    // Reanimated 4 ships its worklet transform in react-native-worklets.
    // MUST be the last plugin in the list.
    plugins: ['react-native-worklets/plugin'],
  };
};
