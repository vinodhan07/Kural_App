const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const { load } = require("@expo/env");

// Load master .env from root workspace so a single .env serves both backend & frontend
load(path.resolve(__dirname, ".."));

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push("wasm");

module.exports = config;
