// Cross-verify: the owner-side "prove your accounts" flow. Platform-agnostic
// prove registry + matcher + proof capture, with a native/web-split engine over
// libveritas 0.4.6's crossverify bindings.

export * from "./platforms";
export * from "./capture";
export * from "./telegram";
export * from "./engine.types";
export { textMentions, postClaims, profileMentions, claimPostText, CLAIM_SUFFIX } from "./match";
// `engine` resolves to engine.ts (native) or engine.web.ts (web) via Metro.
export { engine, verifyProof, verifyRecordClaim } from "./engine";
