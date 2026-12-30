import { getEnvConfig, type AppEnvConfig } from "./env";

export const SESSION_COOKIE_NAME = "bkc_session";

export interface SessionTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Performs a constant-time string comparison to avoid timing side-channels.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;

  for (let i = 0; i < maxLen; i += 1) {
    const x = i < aBytes.length ? aBytes[i] : 0;
    const y = i < bBytes.length ? bBytes[i] : 0;
    diff |= x ^ y;
  }

  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Creates an HMAC-SHA256 signed session token valid for maxAgeSeconds.
 */
export async function createSessionToken(
  subject: string,
  secret: string,
  maxAgeSeconds: number,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  const payload: SessionTokenPayload = {
    sub: subject,
    iat: nowSeconds,
    exp: nowSeconds + maxAgeSeconds,
  };
  const encodedPayload = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(encodedPayload)
  );
  const encodedSignature = toBase64Url(new Uint8Array(signatureBuffer));
  return `${encodedPayload}.${encodedSignature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and returns its payload when valid and unexpired.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<SessionTokenPayload | null> {
  if (!token || typeof token !== "string") {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, encodedSignature] = parts;
  if (!encodedPayload || !encodedSignature) {
    return null;
  }

  try {
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(encodedSignature);
    const isValid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      textEncoder.encode(encodedPayload)
    );

    if (!isValid) {
      return null;
    }

    const payloadJson = textDecoder.decode(fromBase64Url(encodedPayload));
    const payload = JSON.parse(payloadJson) as Partial<SessionTokenPayload>;

    if (
      typeof payload.sub !== "string" ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    if (payload.exp <= nowSeconds) {
      return null;
    }

    return payload as SessionTokenPayload;
  } catch {
    return null;
  }
}

export interface LoginAttemptInput {
  passcode?: string;
  username?: string;
  password?: string;
}

/**
 * Validates household credentials against configured passcode and/or username+password.
 */
export function verifyHouseholdCredentials(
  input: LoginAttemptInput,
  config: AppEnvConfig = getEnvConfig()
): { valid: boolean; subject: string } {
  const passcode = (input.passcode ?? "").trim();
  const username = (input.username ?? "").trim();
  const password = input.password ?? "";

  if (config.authPasscode && passcode.length > 0) {
    if (constantTimeEqual(passcode, config.authPasscode)) {
      return { valid: true, subject: config.authUsername };
    }
  }

  if (config.authPassword && password.length > 0) {
    const expectedUser = config.authUsername;
    const providedUser = username || expectedUser;
    if (
      constantTimeEqual(providedUser, expectedUser) &&
      constantTimeEqual(password, config.authPassword)
    ) {
      return { valid: true, subject: expectedUser };
    }
  }

  return { valid: false, subject: "" };
}
