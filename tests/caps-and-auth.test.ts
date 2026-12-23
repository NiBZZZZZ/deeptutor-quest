import { describe, expect, it } from "vitest";
import {
  assertDevBypassSafe,
  computePinBackoffSeconds,
  hashDeviceToken,
  hashPin,
  verifyPinHash,
} from "@/admin/auth";
import { leaksCanonicalAnswer } from "@/eval/coach";

describe("auth, PIN backoff & answer-leak guards", () => {
  it("hashes and verifies 4-digit PINs with scrypt", () => {
    const hash = hashPin("1234");
    expect(verifyPinHash("1234", hash)).toBe(true);
    expect(verifyPinHash("9999", hash)).toBe(false);
    expect(verifyPinHash("1234", "bad-format")).toBe(false);
  });

  it("hashes paired device tokens deterministically with SHA-256", () => {
    const a = hashDeviceToken("token-abc");
    const b = hashDeviceToken("token-abc");
    const c = hashDeviceToken("token-xyz");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });

  it("applies exponential PIN backoff after 5 failures capped at 900s", () => {
    expect(computePinBackoffSeconds(1)).toBe(0);
    expect(computePinBackoffSeconds(5)).toBe(0);
    expect(computePinBackoffSeconds(6)).toBe(30);
    expect(computePinBackoffSeconds(7)).toBe(60);
    expect(computePinBackoffSeconds(8)).toBe(120);
    expect(computePinBackoffSeconds(20)).toBe(900);
  });

  it("blocks DEV_BYPASS_AUTH when NODE_ENV is production", () => {
    const origNodeEnv = process.env.NODE_ENV;
    const origBypass = process.env.DEV_BYPASS_AUTH;
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      process.env.DEV_BYPASS_AUTH = "true";
      expect(() => assertDevBypassSafe()).toThrow(/cannot be enabled in production/);
    } finally {
      (process.env as Record<string, string>).NODE_ENV = origNodeEnv ?? "test";
      process.env.DEV_BYPASS_AUTH = origBypass ?? "false";
    }
  });

  it("detects leaked canonical Track A answers in coach replies", () => {
    expect(leaksCanonicalAnswer("The answer is 42!", "42")).toBe(true);
    expect(leaksCanonicalAnswer("Try adding 4 and 2 first.", "42")).toBe(false);
    expect(leaksCanonicalAnswer("It equals 1/2.", "1/2")).toBe(true);
  });
});
