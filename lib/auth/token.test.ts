import { describe, expect, it } from "vitest";
import { signValue, verifyValue } from "./token";

const SECRET = "a".repeat(64);
const USER_ID = "3f1c2a8e-5b7d-4c6e-9a1b-2d3e4f5a6b7c";

describe("session token", () => {
  it("round-trips a signed value", () => {
    expect(verifyValue(signValue(USER_ID, SECRET), SECRET)).toBe(USER_ID);
  });

  it("rejects a token whose value was swapped (impersonation attempt)", () => {
    const sig = signValue(USER_ID, SECRET).split(".")[1];
    expect(verifyValue(`00000000-0000-4000-8000-000000000000.${sig}`, SECRET)).toBeNull();
  });

  it("rejects a token signed with a different secret", () => {
    expect(verifyValue(signValue(USER_ID, "b".repeat(64)), SECRET)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    expect(verifyValue("", SECRET)).toBeNull();
    expect(verifyValue(USER_ID, SECRET)).toBeNull();
    expect(verifyValue(`${USER_ID}.short`, SECRET)).toBeNull();
  });
});
