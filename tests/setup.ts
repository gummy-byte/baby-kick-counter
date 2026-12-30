import { beforeEach, afterEach } from "vitest";
import { resetDbCache } from "@/db";

beforeEach(() => {
  process.env.AUTH_USERNAME = "family";
  process.env.AUTH_PASSCODE = "2468";
  process.env.AUTH_PASSWORD = "warm-tea-password";
  process.env.AUTH_SECRET = "test-secret-that-is-at-least-32-characters-long";
  process.env.DATABASE_PATH = ":memory:";
});

afterEach(() => {
  resetDbCache();
});
