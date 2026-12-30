/**
 * Validates and exposes server-side environment configuration for auth, database, and sessions.
 */
export interface AppEnvConfig {
  authUsername: string;
  authPasscode: string;
  authPassword: string;
  authSecret: string;
  databasePath: string;
  sessionMaxAgeDays: number;
  sessionMaxAgeSeconds: number;
  isDefaultSecret: boolean;
}

const DEFAULT_FALLBACK_SECRET = "dev-insecure-fallback-secret-change-me";

/**
 * Reads and validates runtime environment variables, ensuring at least one auth credential exists.
 */
export function getEnvConfig(env: NodeJS.ProcessEnv = process.env): AppEnvConfig {
  const authUsername = (env.AUTH_USERNAME ?? "family").trim() || "family";
  const authPasscode = (env.AUTH_PASSCODE ?? "").trim();
  const authPassword = (env.AUTH_PASSWORD ?? "").trim();
  const rawSecret = (env.AUTH_SECRET ?? "").trim();
  const databasePath = (env.DATABASE_PATH ?? "./data/baby-kick-counter.db").trim();

  const parsedDays = Number.parseInt(env.SESSION_MAX_AGE_DAYS ?? "90", 10);
  const sessionMaxAgeDays =
    Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(parsedDays, 365) : 90;

  if (!authPasscode && !authPassword) {
    if (env.NODE_ENV === "production") {
      throw new Error(
        "Missing authentication credential: set AUTH_PASSCODE or AUTH_PASSWORD in environment."
      );
    }
  }

  const effectivePasscode =
    !authPasscode && !authPassword && env.NODE_ENV !== "production" ? "1234" : authPasscode;

  const isDefaultSecret = rawSecret.length < 16;
  if (isDefaultSecret && env.NODE_ENV === "production") {
    throw new Error(
      "Missing or weak AUTH_SECRET: provide at least 16 characters in production."
    );
  }

  return {
    authUsername,
    authPasscode: effectivePasscode,
    authPassword,
    authSecret: rawSecret || DEFAULT_FALLBACK_SECRET,
    databasePath,
    sessionMaxAgeDays,
    sessionMaxAgeSeconds: sessionMaxAgeDays * 24 * 60 * 60,
    isDefaultSecret,
  };
}
