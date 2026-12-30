import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getEnvConfig } from "@/lib/env";

const cookieStoreMap = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStoreMap.get(name);
      return value ? { name, value } : undefined;
    },
  }),
}));

import { GET as healthGet } from "@/app/api/health/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as authStatusGet } from "@/app/api/auth/status/route";
import { GET as sessionsGet, POST as sessionsPost } from "@/app/api/sessions/route";
import {
  GET as sessionDetailGet,
  PATCH as sessionDetailPatch,
  DELETE as sessionDetailDelete,
} from "@/app/api/sessions/[id]/route";
import { GET as settingsGet, PUT as settingsPut } from "@/app/api/settings/route";
import { GET as exportCsvGet } from "@/app/api/export/csv/route";
import { isRequestHttps } from "@/lib/server-auth";

async function authenticateTestCookie() {
  const config = getEnvConfig();
  const token = await createSessionToken(
    config.authUsername,
    config.authSecret,
    3600
  );
  cookieStoreMap.set(SESSION_COOKIE_NAME, token);
}

describe("API routes integration", () => {
  beforeEach(() => {
    cookieStoreMap.clear();
  });

  it("reports healthy SQLite connection on /api/health", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, db: "connected" });
  });

  it("handles login, auth status, and logout", async () => {
    const statusBefore = await (await authStatusGet()).json();
    expect(statusBefore.authenticated).toBe(false);

    const badLogin = await loginPost(
      new NextRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ passcode: "9999" }),
      })
    );
    expect(badLogin.status).toBe(401);

    const goodLogin = await loginPost(
      new NextRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ passcode: "2468" }),
      })
    );
    expect(goodLogin.status).toBe(200);
    const setCookieHeader = goodLogin.headers.get("set-cookie");
    expect(setCookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookieHeader).toContain("HttpOnly");

    const logoutRes = await logoutPost(
      new NextRequest("http://localhost/api/auth/logout", { method: "POST" })
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("blocks unauthenticated access to protected API routes", async () => {
    const resSessions = await sessionsGet(
      new NextRequest("http://localhost/api/sessions")
    );
    expect(resSessions.status).toBe(401);

    const resSettings = await settingsGet();
    expect(resSettings.status).toBe(401);

    const resCsv = await exportCsvGet();
    expect(resCsv.status).toBe(401);
  });

  it("creates, lists, updates, exports, and deletes kick sessions", async () => {
    await authenticateTestCookie();

    const startMs = Date.now() - 600_000;
    const kicks = Array.from({ length: 10 }, (_, idx) => ({
      id: `k-${idx + 1}`,
      sequenceNumber: idx + 1,
      recordedAtMs: startMs + idx * 60_000,
      elapsedMs: idx * 60_000,
    }));

    const createRes = await sessionsPost(
      new NextRequest("http://localhost/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          id: "session-uuid-1",
          startedAtMs: startMs,
          endedAtMs: startMs + 540_000,
          durationMs: 540_000,
          totalPausedMs: 0,
          targetKicks: 10,
          kicks,
          tags: ["After meal", "After meal"],
          notes: "Active evening",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.session.id).toBe("session-uuid-1");
    expect(created.session.tags).toEqual(["After meal"]);
    expect(created.session.completedTarget).toBe(true);

    // Idempotent retry with same ID returns existing record.
    const retryRes = await sessionsPost(
      new NextRequest("http://localhost/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          id: "session-uuid-1",
          startedAtMs: startMs,
          endedAtMs: startMs + 540_000,
          durationMs: 540_000,
          totalPausedMs: 0,
          kicks,
        }),
      })
    );
    expect(retryRes.status).toBe(201);

    const listRes = await sessionsGet(
      new NextRequest("http://localhost/api/sessions")
    );
    const listBody = await listRes.json();
    expect(listBody.sessions).toHaveLength(1);

    const detailRes = await sessionDetailGet(
      new NextRequest("http://localhost/api/sessions/session-uuid-1"),
      { params: Promise.resolve({ id: "session-uuid-1" }) }
    );
    const detailBody = await detailRes.json();
    expect(detailBody.session.kicks).toHaveLength(10);

    const patchRes = await sessionDetailPatch(
      new NextRequest("http://localhost/api/sessions/session-uuid-1", {
        method: "PATCH",
        body: JSON.stringify({ tags: ["Bedtime"], notes: "Updated note" }),
      }),
      { params: Promise.resolve({ id: "session-uuid-1" }) }
    );
    const patched = await patchRes.json();
    expect(patched.session.tags).toEqual(["Bedtime"]);
    expect(patched.session.notes).toBe("Updated note");

    const csvRes = await exportCsvGet();
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("session-uuid-1");
    expect(csvText).toContain("Updated note");

    const deleteRes = await sessionDetailDelete(
      new NextRequest("http://localhost/api/sessions/session-uuid-1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "session-uuid-1" }) }
    );
    expect(deleteRes.status).toBe(200);

    const missingRes = await sessionDetailGet(
      new NextRequest("http://localhost/api/sessions/session-uuid-1"),
      { params: Promise.resolve({ id: "session-uuid-1" }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it("reads and validates household settings", async () => {
    await authenticateTestCookie();

    const initial = await (await settingsGet()).json();
    expect(initial.settings.targetKicks).toBe(10);

    const invalidDateRes = await settingsPut(
      new NextRequest("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({ dueDate: "2026-02-30" }),
      })
    );
    expect(invalidDateRes.status).toBe(400);

    const validUpdateRes = await settingsPut(
      new NextRequest("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          dueDate: "2027-02-15",
          babyName: "Little Bean",
          themePreference: "dark",
          hapticsEnabled: false,
          targetKicks: 10,
        }),
      })
    );
    expect(validUpdateRes.status).toBe(200);
    const updated = await validUpdateRes.json();
    expect(updated.settings.dueDate).toBe("2027-02-15");
    expect(updated.settings.babyName).toBe("Little Bean");
    expect(updated.settings.themePreference).toBe("dark");
    expect(updated.settings.hapticsEnabled).toBe(false);
  });

  it("handles HTTPS detection and malformed payloads cleanly", async () => {
    expect(
      isRequestHttps(
        new NextRequest("http://localhost/api/auth/login", {
          headers: { "x-forwarded-proto": "https" },
        })
      )
    ).toBe(true);

    expect(
      isRequestHttps(
        new NextRequest("http://localhost/api/auth/login", {
          headers: { "x-forwarded-proto": "http" },
        })
      )
    ).toBe(false);

    expect(
      isRequestHttps(new NextRequest("https://kicks.example.com/api/auth/login"))
    ).toBe(true);

    await authenticateTestCookie();

    const badSessionCreate = await sessionsPost(
      new NextRequest("http://localhost/api/sessions", {
        method: "POST",
        body: JSON.stringify({ startedAtMs: 1000, endedAtMs: 2000, kicks: [] }),
      })
    );
    expect(badSessionCreate.status).toBe(400);

    const missingPatch = await sessionDetailPatch(
      new NextRequest("http://localhost/api/sessions/does-not-exist", {
        method: "PATCH",
        body: JSON.stringify({ notes: "hello" }),
      }),
      { params: Promise.resolve({ id: "does-not-exist" }) }
    );
    expect(missingPatch.status).toBe(404);

    const missingDelete = await sessionDetailDelete(
      new NextRequest("http://localhost/api/sessions/does-not-exist", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "does-not-exist" }) }
    );
    expect(missingDelete.status).toBe(404);
  });
});
