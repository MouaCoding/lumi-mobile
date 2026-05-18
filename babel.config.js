module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      // worklets: false prevents babel-preset-expo from adding react-native-worklets/plugin
      // a second time — nativewind/babel already registers it.
      ["babel-preset-expo", { jsxImportSource: "nativewind", worklets: false }],
      "nativewind/babel",
    ],
  };
};
