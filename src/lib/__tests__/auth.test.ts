import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPin,
  isValidPinFormat,
  verifyPin,
  verifySessionToken,
} from "../auth";

describe("auth utilities", () => {
  it("validates 4-digit numeric PINs", () => {
    expect(isValidPinFormat("1234")).toBe(true);
    expect(isValidPinFormat("0000")).toBe(true);
    expect(isValidPinFormat("123")).toBe(false);
    expect(isValidPinFormat("12345")).toBe(false);
    expect(isValidPinFormat("12ab")).toBe(false);
  });

  it("hashes and verifies PINs with unique salts", () => {
    const hash1 = hashPin("2580");
    const hash2 = hashPin("2580");

    expect(hash1).not.toBe(hash2);
    expect(verifyPin("2580", hash1)).toBe(true);
    expect(verifyPin("2580", hash2)).toBe(true);
    expect(verifyPin("9999", hash1)).toBe(false);
    expect(verifyPin("2580", "invalid-format")).toBe(false);
  });

  it("creates, verifies, and rejects tampered session tokens", () => {
    const secret = "super-secret-test-key-123456";
    const token = createSessionToken(secret);

    expect(verifySessionToken(token, secret)).toBe(true);
    expect(verifySessionToken(token, "wrong-secret")).toBe(false);

    const [payload, sig] = token.split(".");
    const tampered = `${payload}.${sig.slice(0, -1)}A`;
    expect(verifySessionToken(tampered, secret)).toBe(false);
    expect(verifySessionToken("", secret)).toBe(false);
  });
});
