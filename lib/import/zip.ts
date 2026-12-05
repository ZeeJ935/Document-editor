// Measures how much a ZIP really expands to, without trusting the sizes it declares (an attacker
// controls those). Each entry is inflated with a hard output cap, so a zip bomb stops at the cap
// instead of exhausting memory inside mammoth. Server-only (node:zlib).
import { inflateRawSync } from "node:zlib";

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;

export type ZipSize = { total: number } | "too-large" | null;

/**
 * Total uncompressed bytes, "too-large" once `limit` is exceeded, or null when the bytes are not
 * a readable ZIP (wrong magic, truncated, encrypted/unsupported compression).
 */
export function measureZip(bytes: Uint8Array, limit: number): ZipSize {
  if (bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null; // "PK"
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // End-of-central-directory record: last 22 bytes plus an optional comment of up to 64 KB.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;

  const entries = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  let total = 0;

  try {
    for (let n = 0; n < entries; n++) {
      if (view.getUint32(p, true) !== CENTRAL_SIG) return null;
      const method = view.getUint16(p + 10, true);
      const compressedSize = view.getUint32(p + 20, true);
      const nameLen = view.getUint16(p + 28, true);
      const extraLen = view.getUint16(p + 30, true);
      const commentLen = view.getUint16(p + 32, true);
      const localOffset = view.getUint32(p + 42, true);
      p += 46 + nameLen + extraLen + commentLen;

      if (view.getUint32(localOffset, true) !== LOCAL_SIG) return null;
      const dataStart =
        localOffset +
        30 +
        view.getUint16(localOffset + 26, true) +
        view.getUint16(localOffset + 28, true);
      const data = bytes.subarray(dataStart, dataStart + compressedSize);
      if (data.length !== compressedSize) return null;

      if (method === 0) {
        total += compressedSize; // stored
      } else if (method === 8) {
        // Throws RangeError past the cap: that's the bomb case.
        total += inflateRawSync(data, { maxOutputLength: limit - total + 1 }).length;
      } else {
        return null;
      }
      if (total > limit) return "too-large";
    }
  } catch (err) {
    if (err instanceof RangeError) return "too-large";
    return null;
  }
  return { total };
}
