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
  async headers() {
    // Defence-in-depth headers on every response. The CSP is deliberately scoped
    // to the directives that CANNOT break the app: frame-ancestors (clickjacking),
    // base-uri (base-tag injection), form-action (form hijacking) and object-src
    // (plugins). We don't set script-src/style-src — the app relies on inline
    // styles (SSR'd hero markup), WASM, Google Fonts, data/blob URIs and wss relay
    // connections, so locking those down needs nonces (a separate, larger pass).
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
    ];
    return [{ source: "/:path*", headers: securityHeaders }];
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
