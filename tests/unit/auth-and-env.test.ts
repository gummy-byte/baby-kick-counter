import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  createSessionToken,
  verifyHouseholdCredentials,
  verifySessionToken,
} from "@/lib/auth";
import { getEnvConfig } from "@/lib/env";

describe("auth and env configuration", () => {
  it("compares strings in constant time", () => {
    expect(constantTimeEqual("1234", "1234")).toBe(true);
    expect(constantTimeEqual("1234", "1235")).toBe(false);
    expect(constantTimeEqual("1234", "12345")).toBe(false);
  });

  it("creates and verifies HMAC-SHA256 session tokens", async () => {
    const secret = "super-secret-signing-key-at-least-32-chars";
    const token = await createSessionToken("family", secret, 3600, 1000);

    const valid = await verifySessionToken(token, secret, 2000);
    expect(valid).toEqual({ sub: "family", iat: 1000, exp: 4600 });

    // Expired token is rejected.
    expect(await verifySessionToken(token, secret, 4600)).toBeNull();

    // Tampered token is rejected.
    const [payload, sig] = token.split(".");
    expect(await verifySessionToken(`${payload}x.${sig}`, secret, 2000)).toBeNull();
    expect(await verifySessionToken(token, "wrong-secret", 2000)).toBeNull();
    expect(await verifySessionToken("invalid", secret, 2000)).toBeNull();
    expect(await verifySessionToken(null, secret, 2000)).toBeNull();
  });

  it("validates household PIN and username/password credentials", () => {
    const config = getEnvConfig({
      NODE_ENV: "test",
      AUTH_USERNAME: "mom",
      AUTH_PASSCODE: "4321",
      AUTH_PASSWORD: "calm-night-password",
      AUTH_SECRET: "0123456789abcdef0123456789abcdef",
    });

    expect(verifyHouseholdCredentials({ passcode: "4321" }, config)).toEqual({
      valid: true,
      subject: "mom",
    });
    expect(verifyHouseholdCredentials({ passcode: "0000" }, config)).toEqual({
      valid: false,
      subject: "",
    });
    expect(
      verifyHouseholdCredentials(
        { username: "mom", password: "calm-night-password" },
        config
      )
    ).toEqual({
      valid: true,
      subject: "mom",
    });
    expect(
      verifyHouseholdCredentials(
        { username: "other", password: "calm-night-password" },
        config
      )
    ).toEqual({
      valid: false,
      subject: "",
    });
  });

  it("enforces required auth env vars in production", () => {
    expect(() =>
      getEnvConfig({
        NODE_ENV: "production",
        AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      })
    ).toThrow(/Missing authentication credential/);

    expect(() =>
      getEnvConfig({
        NODE_ENV: "production",
        AUTH_PASSCODE: "1234",
        AUTH_SECRET: "short",
      })
    ).toThrow(/AUTH_SECRET/);
  });
});
