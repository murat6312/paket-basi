// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // The React Compiler reads `x!.y` of a callback already while the screen is drawn; with x missing the screen breaks,
    // and only in the release build: neither the type check nor a test sees it. Hand x to the callback instead.
    files: ['src/**/*.tsx'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
  },
  {
    ignores: ['dist/*'],
  },
]);
