// Faithful TS port of libveritas_crossverify `matching.rs` (libveritas 0.4.6).
//
// The authoritative check is always libveritas (`verifyClaim`); this mirror
// exists so the prove flow can (a) build suggested back-link text that will
// actually pass, and (b) give an instant "looks right / looks wrong" hint
// before we spend a network round-trip. Keep it byte-for-byte with the Rust:
// any drift here just means a worse hint, never a wrong badge.
//
// Matching is a plain text scan: a handle counts wherever it appears with word
// boundaries, including inside a link (`nacho.io/alice@bitcoin`). So
// `alice@bitcoin.com`, `xalice@bitcoin` and `pay.alice@bitcoin` do NOT match
// `alice@bitcoin`.

// The sentence a post (tweet) must start with to claim a handle.
export const POST_PREFIX = "Verifying myself: I am ";

// A label char: ASCII alphanumeric or '-' (matches Rust `is_label_char`).
function isLabelChar(c: string): boolean {
  return /[a-z0-9-]/i.test(c);
}

// Rust `char::is_alphanumeric` is Unicode-aware; mirror that.
function isAlphanumeric(c: string): boolean {
  return /[\p{L}\p{N}]/u.test(c);
}

// Whether the text immediately AFTER a handle ends it at a boundary.
// `alice@bitcoin.com`, `alice@bitcoins`, `alice@bitcoin@x` continue it;
// `alice@bitcoin.` (end of sentence) ends it.
function endsAtBoundary(after: string): boolean {
  const c0 = after[0];
  const c1 = after[1];
  if (c0 === undefined) return true;
  if (isLabelChar(c0) || c0 === "_" || c0 === "@") return false;
  if (c0 === ".") {
    // '.' followed by an alphanumeric continues the handle; otherwise it ends.
    return c1 === undefined ? true : !isAlphanumeric(c1);
  }
  return true;
}

// Whether `text` contains `handle` with word boundaries. `%40` counts as `@`,
// for links that percent-encode it. `handle` must already be canonical
// (lowercase, trimmed).
export function textMentions(text: string, handle: string): boolean {
  const hay = text.toLowerCase().replace(/%40/g, "@");
  const needle = handle;
  if (!needle) return false;
  let from = 0;
  for (;;) {
    const i = hay.indexOf(needle, from);
    if (i < 0) return false;
    const before = i > 0 ? hay[i - 1] : undefined;
    const badBefore =
      before !== undefined &&
      (isLabelChar(before) || before === "." || before === "_");
    if (!badBefore && endsAtBoundary(hay.slice(i + needle.length))) {
      return true;
    }
    from = i + 1;
  }
}

// Whether a post claims `handle`: it starts with `Verifying myself: I am
// <handle>` (case-insensitive, leading whitespace ignored), the handle ending
// at a word boundary. Anything may follow (e.g. a link).
export function postClaims(text: string, handle: string): boolean {
  const t = text.replace(/^\s+/, "").toLowerCase();
  const want = (POST_PREFIX + handle).toLowerCase();
  if (!t.startsWith(want)) return false;
  return endsAtBoundary(t.slice(want.length));
}

// Whether a profile field points at `handle`: in its text or any link target.
export function profileMentions(
  text: string,
  links: string[],
  handle: string,
): boolean {
  return textMentions(text, handle) || links.some((l) => textMentions(l, handle));
}
