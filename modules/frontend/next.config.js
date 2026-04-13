const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  webpack(config) {
    config.resolve.alias["@core"] = path.resolve(__dirname, "../../core");
    return config;
  },
};

module.exports = nextConfig;
