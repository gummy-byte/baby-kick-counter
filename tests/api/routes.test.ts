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
import {
  POST as widgetTokenPost,
  DELETE as widgetTokenDelete,
} from "@/app/api/widget/token/route";
import { GET as widgetSummaryGet } from "@/app/api/widget/summary/route";
import { POST as widgetActionPost } from "@/app/api/widget/action/route";
import {
  GET as activeSessionGet,
  POST as activeSessionPost,
  PUT as activeSessionPut,
} from "@/app/api/active-session/route";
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

  it("manages widget token lifecycle and serves authenticated widget summaries", async () => {
    // Unauthenticated token generation is blocked.
    const unauthPost = await widgetTokenPost();
    expect(unauthPost.status).toBe(401);

    // Summary rejects requests when widget access is disabled.
    const disabledSummary = await widgetSummaryGet(
      new NextRequest("http://localhost/api/widget/summary")
    );
    expect(disabledSummary.status).toBe(401);

    await authenticateTestCookie();

    // Configure EDD and add a session today.
    await settingsPut(
      new NextRequest("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({ dueDate: "2027-02-15", babyName: "Bean" }),
      })
    );

    const startMs = Date.UTC(2026, 11, 30, 6, 0, 0);
    await sessionsPost(
      new NextRequest("http://localhost/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          id: "w-session-1",
          startedAtMs: startMs,
          endedAtMs: startMs + 11 * 60_000,
          durationMs: 11 * 60_000,
          totalPausedMs: 0,
          targetKicks: 10,
          kicks: Array.from({ length: 10 }, (_, idx) => ({
            sequenceNumber: idx + 1,
            recordedAtMs: startMs + idx * 60_000,
            elapsedMs: idx * 60_000,
          })),
        }),
      })
    );

    // Generate widget token.
    const tokenRes = await widgetTokenPost();
    expect(tokenRes.status).toBe(200);
    const { widgetToken } = (await tokenRes.json()) as { widgetToken: string };
    expect(widgetToken).toHaveLength(48);

    // Wrong token is rejected.
    const wrongTokenRes = await widgetSummaryGet(
      new NextRequest("http://localhost/api/widget/summary", {
        headers: { Authorization: "Bearer wrong-token" },
      })
    );
    expect(wrongTokenRes.status).toBe(401);

    // Valid Bearer token returns gestational info, today count, and last session.
    const summaryRes = await widgetSummaryGet(
      new NextRequest(
        "http://localhost/api/widget/summary?date=2026-12-30&tzOffsetMinutes=-480",
        {
          headers: { Authorization: `Bearer ${widgetToken}` },
        }
      )
    );
    expect(summaryRes.status).toBe(200);
    const summary = await summaryRes.json();
    expect(summary.babyName).toBe("Bean");
    expect(summary.gestational.label).toBe("33w 2d");
    expect(summary.today.sessionCount).toBe(1);
    expect(summary.today.averageDurationLabel).toBe("11 min");
    expect(summary.lastSession.kickCount).toBe(10);

    // Disable widget clears token and blocks further calls.
    const disableRes = await widgetTokenDelete();
    expect(disableRes.status).toBe(200);

    const afterDisable = await widgetSummaryGet(
      new NextRequest("http://localhost/api/widget/summary", {
        headers: { Authorization: `Bearer ${widgetToken}` },
      })
    );
    expect(afterDisable.status).toBe(401);
  });

  it("supports interactive widget actions, offline batch ops, auto-completion, and PWA active-session sync", async () => {
    // Active session API requires cookie auth.
    expect((await activeSessionGet()).status).toBe(401);
    expect(
      (
        await activeSessionPut(
          new NextRequest("http://localhost/api/active-session", {
            method: "PUT",
            body: JSON.stringify({ activeSession: null }),
          })
        )
      ).status
    ).toBe(401);

    await authenticateTestCookie();

    // Set target kicks to 5 to verify auto-completion cleanly.
    await settingsPut(
      new NextRequest("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({ targetKicks: 5 }),
      })
    );

    const { widgetToken } = (await (await widgetTokenPost()).json()) as {
      widgetToken: string;
    };

    // Invalid token and invalid payloads on /api/widget/action are rejected.
    const unauthAction = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        body: JSON.stringify({ action: "tap" }),
      })
    );
    expect(unauthAction.status).toBe(401);

    const badAction = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({ action: "unknown" }),
      })
    );
    expect(badAction.status).toBe(400);

    // Single tap starts an active session and syncs to /api/active-session.
    const t0 = Date.UTC(2026, 11, 30, 8, 0, 0);
    const tap1Res = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({
          action: "tap",
          ts: t0,
          date: "2026-12-30",
          tzOffsetMinutes: -480,
        }),
      })
    );
    expect(tap1Res.status).toBe(200);
    const tap1Body = await tap1Res.json();
    expect(tap1Body.completedSessions).toHaveLength(0);
    expect(tap1Body.summary.activeSession.kicks).toHaveLength(1);

    // PWA sees the same active session immediately.
    const pwaSync1 = await (await activeSessionGet()).json();
    expect(pwaSync1.activeSession.kicks).toHaveLength(1);

    // Offline queued batch ops (including duplicate timestamp idempotency and undo) work cleanly.
    const batchRes = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({
          ops: [
            { type: "tap", ts: t0 }, // duplicate ignored
            { type: "tap", ts: t0 + 30_000 },
            { type: "tap", ts: t0 + 60_000 },
            { type: "undo" },
            { type: "tap", ts: t0 + 90_000 },
          ],
          date: "2026-12-30",
          tzOffsetMinutes: -480,
        }),
      })
    );
    expect(batchRes.status).toBe(200);
    const batchBody = await batchRes.json();
    expect(batchBody.summary.activeSession.kicks).toHaveLength(3);

    // Reaching targetKicks (5) auto-completes and archives the session.
    const completeRes = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({
          ops: [
            { type: "tap", ts: t0 + 120_000 },
            { type: "tap", ts: t0 + 180_000 },
          ],
          date: "2026-12-30",
          tzOffsetMinutes: -480,
        }),
      })
    );
    expect(completeRes.status).toBe(200);
    const completeBody = await completeRes.json();
    expect(completeBody.completedSessions).toHaveLength(1);
    expect(completeBody.completedSessions[0].kickCount).toBe(5);
    expect(completeBody.completedSessions[0].completedTarget).toBe(true);
    expect(completeBody.summary.activeSession).toBeNull();
    expect(completeBody.summary.lastSession.kickCount).toBe(5);

    // Finish early and discard actions work as expected.
    await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({ action: "tap", ts: t0 + 300_000 }),
      })
    );
    const finishRes = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({ action: "finish", ts: t0 + 360_000 }),
      })
    );
    const finishBody = await finishRes.json();
    expect(finishBody.completedSessions).toHaveLength(1);
    expect(finishBody.completedSessions[0].completedTarget).toBe(false);
    expect(finishBody.summary.activeSession).toBeNull();

    // PWA PUT /api/active-session persists and clears cleanly.
    const putRes = await activeSessionPut(
      new NextRequest("http://localhost/api/active-session", {
        method: "PUT",
        body: JSON.stringify({
          activeSession: {
            id: "pwa-active-1",
            startedAtMs: t0 + 500_000,
            pausedAtMs: null,
            totalPausedMs: 0,
            targetKicks: 5,
            kicks: [
              {
                id: "k-1",
                sequenceNumber: 1,
                recordedAtMs: t0 + 500_000,
                elapsedMs: 0,
              },
            ],
          },
        }),
      })
    );
    expect(putRes.status).toBe(200);
    expect((await (await activeSessionGet()).json()).activeSession.id).toBe(
      "pwa-active-1"
    );

    // Discard via widget clears the PWA-started active session.
    const discardRes = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({ action: "discard" }),
      })
    );
    expect((await discardRes.json()).summary.activeSession).toBeNull();
  });

  it("merges PWA and widget taps into one session and prevents stale browser overwrites", async () => {
    expect(
      (
        await activeSessionPost(
          new NextRequest("http://localhost/api/active-session", {
            method: "POST",
            body: JSON.stringify({ action: "tap" }),
          })
        )
      ).status
    ).toBe(401);

    await authenticateTestCookie();
    await settingsPut(
      new NextRequest("http://localhost/api/settings", {
        method: "PUT",
        body: JSON.stringify({ targetKicks: 10 }),
      })
    );
    const { widgetToken } = (await (await widgetTokenPost()).json()) as {
      widgetToken: string;
    };

    const t0 = Date.UTC(2026, 11, 31, 4, 0, 0);

    // 1. User starts session with 1 tap inside the PWA.
    const pwaTap1 = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "tap", id: "pwa-k1", ts: t0 }),
      })
    );
    expect(pwaTap1.status).toBe(200);
    const pwaSession = (await pwaTap1.json()).activeSession;
    expect(pwaSession.kicks).toHaveLength(1);

    // 2. User switches to Home Screen and taps 4 times on the widget (plus 1 retry duplicate).
    const widgetRes = await widgetActionPost(
      new NextRequest("http://localhost/api/widget/action", {
        method: "POST",
        headers: { Authorization: `Bearer ${widgetToken}` },
        body: JSON.stringify({
          ops: [
            { id: "w-1", type: "tap", ts: t0 + 10_000 },
            { id: "w-1", type: "tap", ts: t0 + 10_500 }, // same op id retry ignored
            { id: "w-2", type: "tap", ts: t0 + 20_000 },
            { id: "w-3", type: "tap", ts: t0 + 30_000 },
            { id: "w-4", type: "tap", ts: t0 + 40_000 },
          ],
        }),
      })
    );
    expect(widgetRes.status).toBe(200);
    const widgetActive = (await widgetRes.json()).summary.activeSession;
    expect(widgetActive.id).toBe(pwaSession.id);
    expect(widgetActive.kicks).toHaveLength(5);

    // 3. Stale browser PUT with only 1 kick must NOT overwrite the server's 5 kicks.
    const stalePut = await activeSessionPut(
      new NextRequest("http://localhost/api/active-session", {
        method: "PUT",
        body: JSON.stringify({ activeSession: pwaSession }),
      })
    );
    expect(stalePut.status).toBe(200);
    expect((await stalePut.json()).activeSession.kicks).toHaveLength(5);

    // 4. Atomic PWA pause, resume, tap, undo, and discard preserve server count cleanly.
    const pausedRes = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "pause", ts: t0 + 50_000 }),
      })
    );
    expect((await pausedRes.json()).activeSession.pausedAtMs).toBe(t0 + 50_000);

    const resumedRes = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "resume", ts: t0 + 60_000 }),
      })
    );
    const resumedBody = await resumedRes.json();
    expect(resumedBody.activeSession.pausedAtMs).toBeNull();
    expect(resumedBody.activeSession.totalPausedMs).toBe(10_000);

    const pwaTap6 = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "tap", id: "pwa-k6", ts: t0 + 70_000 }),
      })
    );
    expect((await pwaTap6.json()).activeSession.kicks).toHaveLength(6);

    const discardRes = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "discard" }),
      })
    );
    expect((await discardRes.json()).activeSession).toBeNull();

    // Batch ops and validation checks on POST /api/active-session.
    const batchPwa = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({
          ops: [
            { id: "b-1", type: "tap", ts: t0 + 100_000 },
            { id: "b-2", type: "tap", ts: t0 + 110_000 },
          ],
        }),
      })
    );
    expect(batchPwa.status).toBe(200);
    expect((await batchPwa.json()).activeSession.kicks).toHaveLength(2);

    const invalidPwaOp = await activeSessionPost(
      new NextRequest("http://localhost/api/active-session", {
        method: "POST",
        body: JSON.stringify({ action: "not-valid" }),
      })
    );
    expect(invalidPwaOp.status).toBe(400);
  });
});
