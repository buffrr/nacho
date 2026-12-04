// Editable SIP-7 record model for the web manager — mirrors the app's
// fabricResolver.EditableRecord. A record is a type (txt/addr), a key, and one
// or more string values.

export type EditableRecord = {
  type: "txt" | "addr";
  key: string;
  value: string[];
};

type ZoneJson = {
  records?: { type?: string; key?: string; value?: unknown; version?: unknown }[];
};

// Pull the editable records + current sequence number out of a resolved zone
// (fabric's zone.toJson()). The `seq` row carries the last publish's version; a
// new publish must exceed it.
export function editableFromZone(zone: ZoneJson): {
  records: EditableRecord[];
  seq: number;
} {
  const records: EditableRecord[] = [];
  let seq = 0;
  for (const r of zone.records ?? []) {
    if (r.type === "seq") {
      seq = Number(r.version ?? 0);
    } else if ((r.type === "txt" || r.type === "addr") && typeof r.key === "string") {
      records.push({
        type: r.type,
        key: r.key,
        value: Array.isArray(r.value) ? r.value.map(String) : [],
      });
    }
  }
  return { records, seq };
}

// The next sequence number: unix seconds, but always greater than the current
// seq (clocks/duplicate-second safety) — matches the app's convention.
export function nextSeq(currentSeq: number): number {
  return Math.max(Math.floor(Date.now() / 1000), currentSeq + 1);
}
