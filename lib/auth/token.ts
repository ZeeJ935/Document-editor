import { createHmac, timingSafeEqual } from "node:crypto";

// Pure sign/verify so the tamper-resistance logic is unit-testable without Next.js cookies.
// Token format: `<value>.<base64url HMAC-SHA256(value)>`.

function mac(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function signValue(value: string, secret: string): string {
  return `${value}.${mac(value, secret)}`;
}

export function verifyValue(token: string, secret: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(mac(value, secret));
  // timingSafeEqual throws on length mismatch, so check length first.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return value;
}
