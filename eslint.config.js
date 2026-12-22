// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // .expo holds Expo's generated router types, which carry their own
    // blanket eslint-disable header.
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*'],
  },
  {
    // Repo-root maintenance scripts and Expo config plugins are CommonJS run by
    // Node, not by Metro. Without declaring that, `require`/`__dirname`/`module`
    // read as undefined globals and each file reports a spurious `no-undef`.
    files: ['*.js', 'scripts/**/*.js', 'plugins/**/*.js', 'modules/**/*.plugin.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        __dirname: 'readonly',
        __filename: 'readonly',
        module: 'writable',
        require: 'readonly',
        process: 'readonly',
        console: 'readonly',
      },
    },
  },
  {
    // Several tests must set the time zone before the code under test is loaded.
    files: ['tests/**'],
    rules: { 'import/first': 'off' },
  },
]);
