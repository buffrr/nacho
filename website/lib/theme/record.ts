// Read a handle's theme from its records. The theme is a single txt record,
// key "theme", whose value[0] is the JSON ThemeRecord (≤512 bytes). It is NOT a
// profile link — `displayRecords` (lib/peek) drops it — so it only drives styling.
import { validate, resolve, type ThemeRecord, type Tokens, type BaseName } from "./theme";

export const THEME_KEY = "theme";

type RawRecord = { type: string; key?: string; value?: string[] };

// Parse + validate the theme record from a zone's raw records. null when absent
// or unusable (→ resolve() still returns the default nacho tokens).
export function themeFromRecords(records: RawRecord[]): ThemeRecord | null {
  const rec = records.find((r) => r.type === "txt" && r.key === THEME_KEY && r.value?.[0]);
  if (!rec) return null;
  try {
    return validate(JSON.parse(rec.value![0] as string));
  } catch {
    return null;
  }
}

const BASES: BaseName[] = ["nacho", "pop", "terminal", "amber"];

// Resolve the tokens to render a handle: its theme record, or — for previewing —
// a `?theme=<base>` override naming one of the four bases.
export function tokensFor(records: RawRecord[], override?: string | null): Tokens {
  if (override && (BASES as string[]).includes(override)) {
    return resolve({ v: 1, base: override as BaseName });
  }
  return resolve(themeFromRecords(records));
}
