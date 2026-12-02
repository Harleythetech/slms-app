module.exports = function (api) {
  const isTest = process.env.NODE_ENV === 'test';
  api.cache(true);

  // Jest does not need the NativeWind JSX transform, and skipping it keeps
  // jest.mock() factories free of the injected CSS-interop runtime.
  const presets = isTest
    ? ['babel-preset-expo']
    : [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'];

  const plugins = ['react-native-worklets/plugin'];

  return { presets, plugins };
};
