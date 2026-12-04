const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // This app lives in a subdir of the RN repo (which has its own lockfile), so
  // pin file-tracing to website/ — otherwise Next infers the repo root.
  outputFileTracingRoot: path.join(__dirname),
  // libveritas' Node build loads its .wasm via readFileSync relative to its own
  // files, so it must stay unbundled in node_modules (server-side only).
  serverExternalPackages: ["@spacesprotocol/libveritas"],
  // The canonical policy lives at /privacy. Redirect the legacy URL that the Play
  // Console privacy-policy field pointed at so it keeps resolving.
  async redirects() {
    return [
      { source: "/privacy-policy.html", destination: "/privacy", permanent: true },
      // The manage app moved to /app; keep the old path working.
      { source: "/manage", destination: "/app", permanent: false },
    ];
  },
  webpack(config, { isServer }) {
    if (!isServer) {
      // In the browser bundle, point libveritas at a shim that exposes the web
      // (WASM) build with `__wbg_init` as a named export — fabric-web needs it,
      // and the raw web build only provides it as `default`. The `$` makes this
      // an EXACT match so the "." subpath is aliased but nothing else is. (On the
      // server, libveritas stays external via serverExternalPackages above.)
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@spacesprotocol/libveritas$": path.resolve(
          __dirname,
          "lib/libveritas-web.js",
        ),
      };
    }
    return config;
  },
};

module.exports = nextConfig;
