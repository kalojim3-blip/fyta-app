import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPin,
  isValidEmail,
  isValidPinFormat,
  isValidProfileName,
  parseSessionToken,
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

  it("validates profile names and emails", () => {
    expect(isValidProfileName("Δημήτρης")).toBe(true);
    expect(isValidProfileName("   ")).toBe(false);
    expect(isValidProfileName("α".repeat(41))).toBe(false);

    expect(isValidEmail("user@gmail.com")).toBe(true);
    expect(isValidEmail("name.surname+fyta@example.gr")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("user@domain")).toBe(false);
    expect(isValidEmail("")).toBe(false);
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
    expect(parseSessionToken(token, secret)).toEqual({
      valid: true,
      profileId: null,
    });
    expect(verifySessionToken(token, "wrong-secret")).toBe(false);

    const tokenWithProfile = createSessionToken(secret, "profile-uuid-123");
    expect(parseSessionToken(tokenWithProfile, secret)).toEqual({
      valid: true,
      profileId: "profile-uuid-123",
    });

    const [payload, sig] = token.split(".");
    const replacementChar = sig.slice(-1) === "A" ? "B" : "A";
    const tampered = `${payload}.${sig.slice(0, -1)}${replacementChar}`;
    expect(verifySessionToken(tampered, secret)).toBe(false);
    expect(verifySessionToken("", secret)).toBe(false);
  });
});
