// Client-bundle shim for @spacesprotocol/libveritas (aliased in next.config.js
// for the browser build only).
//
// fabric-web reads `libveritas.__wbg_init` as a namespace member, but libveritas'
// web build exports its wasm-bindgen init only as the DEFAULT export — so webpack
// fails the client build with "'__wbg_init' is not exported". This re-exports the
// web build and adds `__wbg_init` as a NAMED export so fabric-web resolves it.
//
// We import web.js by relative path on purpose: the package's "exports" map only
// exposes ".", which resolves to the web build via the default condition anyway —
// but we need a stable handle to it that also carries the named init.
import initDefault from "../node_modules/@spacesprotocol/libveritas/web.js";

export * from "../node_modules/@spacesprotocol/libveritas/web.js";
export default initDefault;
export const __wbg_init = initDefault;
