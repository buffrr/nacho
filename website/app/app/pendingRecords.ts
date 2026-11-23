// Records to pre-fill once a freshly claimed name goes live. A free claim proves
// a social account (X tweet / HN / SN) and mints the name on-chain, but the name
// has no certificate for a few hours, so its records can't be published yet. We
// stash the proven account here (keyed to this browser); when the user next opens
// the live name in the editor, HandleEditor pre-fills it as an unsaved row — a
// verified one for X (the tweet proof rides along) — so they publish with one tap
// instead of re-adding and re-proving it.

export type PendingRecord = {
  handle: string;
  type: "txt" | "addr";
  key: string;
  value: string[]; // [account, ...proof] — e.g. ["alice", "tweet:123"] for X
};

const KEY = "nacho.pendingRecords";

export function getPendingRecords(): PendingRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as PendingRecord[]) : [];
    return Array.isArray(arr)
      ? arr.filter(
          (r) =>
            r && typeof r.handle === "string" && typeof r.key === "string" && Array.isArray(r.value),
        )
      : [];
  } catch {
    return [];
  }
}

function write(list: PendingRecord[]): void {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable — pre-fill is a convenience, not critical */
  }
}

// Stash a record to pre-fill later. Deduped per (handle, key): a re-claim or a
// second attempt replaces the earlier stash rather than piling up.
export function addPendingRecord(rec: PendingRecord): void {
  const rest = getPendingRecords().filter(
    (r) => !(r.handle === rec.handle && r.key === rec.key),
  );
  write([...rest, rec]);
}

// The pending records for one handle (non-destructive). The editor injects these
// as unsaved rows every time it opens the live name; they persist — so a reopen
// before publishing re-fills them — until publish clears them. Non-destructive so
// React's dev double-mount can't silently drop the stash.
export function pendingRecordsFor(handle: string): PendingRecord[] {
  return getPendingRecords().filter((r) => r.handle === handle);
}

// Drop a handle's pending records — called after a successful publish, once the
// record is actually on the name.
export function clearPendingRecords(handle: string): void {
  const rest = getPendingRecords().filter((r) => r.handle !== handle);
  if (rest.length !== getPendingRecords().length) write(rest);
}
