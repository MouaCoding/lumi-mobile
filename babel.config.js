module.exports = function (api) {
  // Key the babel cache on the build env so the production-only console-strip
  // plugin below is recomputed correctly. (Can't use api.cache(true) here —
  // .forever() conflicts with reading env.)
  const env = process.env.BABEL_ENV || process.env.NODE_ENV;
  api.cache.using(() => env);

  // Strip console.* from production bundles only. Guarded by env so it is NOT
  // referenced under test (jest runs NODE_ENV=test) or dev — that keeps logs in
  // development and avoids loading the plugin where it isn't installed/needed.
  const isProduction = env === "production";

  return {
    presets: [
      // worklets: false prevents babel-preset-expo from adding react-native-worklets/plugin
      // a second time — nativewind/babel already registers it.
      ["babel-preset-expo", { jsxImportSource: "nativewind", worklets: false }],
      "nativewind/babel",
    ],
    plugins: isProduction
      ? [["transform-remove-console", { exclude: ["error", "warn"] }]]
      : [],
  };
};
