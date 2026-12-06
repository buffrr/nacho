import qrcode from "qrcode-generator";

// The bundled @types only cover the string-builder helpers, not the per-module
// accessors we need to draw the code ourselves. Augment them.
interface QrModel {
  addData(data: string, mode?: string): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
}

// Encode `text` into a square boolean matrix (true = dark module). Error level M
// is the wallet default; type 0 auto-sizes to fit the data. Returns an empty
// matrix if the text can't be encoded (e.g. too long), so callers can skip the QR
// rather than crash.
export function qrMatrix(text: string): boolean[][] {
  try {
    const q = qrcode(0, "M") as unknown as QrModel;
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    const out: boolean[][] = [];
    for (let r = 0; r < n; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < n; c++) row.push(q.isDark(r, c));
      out.push(row);
    }
    return out;
  } catch {
    return [];
  }
}
