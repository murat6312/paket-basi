const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The browser version's database engine.
config.resolver.assetExts.push('wasm');
module.exports = config;
