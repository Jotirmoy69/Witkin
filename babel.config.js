module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      // No `jsxImportSource: 'nativewind'`: the app styles with `style`, and that
      // runtime drops function styles on Pressable (buttons lost their look).
      'babel-preset-expo',
    ],
    // Reanimated 4 ships its worklet transform in react-native-worklets.
    // MUST be the last plugin in the list.
    plugins: ['react-native-worklets/plugin'],
  };
};
