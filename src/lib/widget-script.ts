/**
 * Generates a ready-to-paste iOS Scriptable 1.8+ interactive widget script
 * with local-first FileManager caching, offline tap queue, and live native timer.
 */
export function generateScriptableWidgetScript(
  appOrigin: string,
  widgetToken: string
): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, "");

  return `// Baby Kick Counter — Interactive iOS Home & Lock Screen Widget (Scriptable 1.8+)
// Tap "+1 Kick" directly on your Home Screen to count without opening the app.
// Tapping outside buttons opens the full Baby Kick Counter web app.

const APP_URL = ${JSON.stringify(cleanOrigin)};
const WIDGET_TOKEN = ${JSON.stringify(widgetToken)};

const fm = FileManager.local();
const CACHE_PATH = fm.joinPath(
  fm.documentsDirectory(),
  "baby-kick-counter-widget-cache.json"
);

const now = new Date();
const yyyy = now.getFullYear();
const mm = String(now.getMonth() + 1).padStart(2, "0");
const dd = String(now.getDate()).padStart(2, "0");
const localDate = \`\${yyyy}-\${mm}-\${dd}\`;
const tzOffset = now.getTimezoneOffset();

function loadCache() {
  try {
    if (fm.fileExists(CACHE_PATH)) {
      const parsed = JSON.parse(fm.readString(CACHE_PATH));
      return {
        summary: parsed.summary || null,
        pendingOps: Array.isArray(parsed.pendingOps) ? parsed.pendingOps : [],
        lastActionAt: typeof parsed.lastActionAt === "number" ? parsed.lastActionAt : 0,
        lastSyncedAt: typeof parsed.lastSyncedAt === "number" ? parsed.lastSyncedAt : 0,
      };
    }
  } catch (err) {
    // Ignore corrupted cache and rebuild cleanly.
  }
  return { summary: null, pendingOps: [], lastActionAt: 0, lastSyncedAt: 0 };
}

function saveCache(cache) {
  try {
    fm.writeString(CACHE_PATH, JSON.stringify(cache));
  } catch (err) {
    // Ignore local write errors gracefully.
  }
}

function formatDurationHuman(ms) {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  if (totalMin < 1) {
    return \`\${Math.max(1, Math.round(ms / 1000))} sec\`;
  }
  if (totalMin < 60) return \`\${totalMin} min\`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? \`\${hrs}h \${mins}m\` : \`\${hrs}h\`;
}

function applyOpLocally(cache, op) {
  const summary = cache.summary || {
    babyName: null,
    dueDate: null,
    targetKicks: 10,
    gestational: null,
    activeSession: null,
    today: {
      date: localDate,
      sessionCount: 0,
      completedCount: 0,
      averageDurationMs: null,
      averageDurationLabel: null,
    },
    lastSession: null,
    updatedAt: new Date(op.ts).toISOString(),
  };

  const targetKicks = summary.targetKicks || 10;
  let active = summary.activeSession;

  if (op.type === "tap") {
    if (!active) {
      active = {
        id: \`local_\${op.ts}\`,
        startedAtMs: op.ts,
        pausedAtMs: null,
        totalPausedMs: 0,
        targetKicks,
        kicks: [{ id: \`k_\${op.ts}_1\`, sequenceNumber: 1, recordedAtMs: op.ts, elapsedMs: 0 }],
      };
    } else {
      const pausedTotal =
        active.pausedAtMs !== null
          ? active.totalPausedMs + Math.max(0, op.ts - active.pausedAtMs)
          : active.totalPausedMs;
      const elapsedMs = Math.max(0, op.ts - active.startedAtMs - pausedTotal);
      active = {
        ...active,
        pausedAtMs: null,
        totalPausedMs: pausedTotal,
        kicks: [
          ...active.kicks,
          {
            id: \`k_\${op.ts}_\${active.kicks.length + 1}\`,
            sequenceNumber: active.kicks.length + 1,
            recordedAtMs: op.ts,
            elapsedMs,
          },
        ],
      };
    }

    if (active.kicks.length >= active.targetKicks) {
      const dur = Math.max(0, op.ts - active.startedAtMs - active.totalPausedMs);
      summary.lastSession = {
        id: active.id,
        startedAt: new Date(active.startedAtMs).toISOString(),
        kickCount: active.kicks.length,
        targetKicks: active.targetKicks,
        completedTarget: true,
        durationMs: dur,
        durationLabel: formatDurationHuman(dur),
        timeOfDay: "morning",
      };
      summary.today = {
        ...summary.today,
        sessionCount: (summary.today.sessionCount || 0) + 1,
        completedCount: (summary.today.completedCount || 0) + 1,
      };
      summary.activeSession = null;
    } else {
      summary.activeSession = active;
    }
  } else if (op.type === "undo") {
    if (active && active.kicks.length > 1) {
      summary.activeSession = {
        ...active,
        kicks: active.kicks.slice(0, -1),
      };
    } else {
      summary.activeSession = null;
    }
  } else if (op.type === "finish") {
    if (active && active.kicks.length > 0) {
      const dur = Math.max(0, op.ts - active.startedAtMs - active.totalPausedMs);
      summary.lastSession = {
        id: active.id,
        startedAt: new Date(active.startedAtMs).toISOString(),
        kickCount: active.kicks.length,
        targetKicks: active.targetKicks,
        completedTarget: active.kicks.length >= active.targetKicks,
        durationMs: dur,
        durationLabel: formatDurationHuman(dur),
        timeOfDay: "morning",
      };
      summary.today = {
        ...summary.today,
        sessionCount: (summary.today.sessionCount || 0) + 1,
      };
      summary.activeSession = null;
    }
  }

  summary.updatedAt = new Date(op.ts).toISOString();
  cache.summary = summary;
  cache.pendingOps.push(op);
  cache.lastActionAt = Date.now();
  return cache;
}

async function syncPendingOps(cache, timeoutSeconds) {
  if (!cache.pendingOps || cache.pendingOps.length === 0) return false;
  const req = new Request(\`\${APP_URL}/api/widget/action\`);
  req.method = "POST";
  req.headers = {
    Authorization: \`Bearer \${WIDGET_TOKEN}\`,
    "Content-Type": "application/json",
  };
  req.body = JSON.stringify({
    ops: cache.pendingOps,
    date: localDate,
    tzOffsetMinutes: tzOffset,
  });
  req.timeoutInterval = timeoutSeconds;
  const res = await req.loadJSON();
  if (res && res.summary && !res.error) {
    cache.summary = res.summary;
    cache.pendingOps = [];
    cache.lastSyncedAt = Date.now();
    cache.lastActionAt = Date.now();
    saveCache(cache);
    return true;
  }
  return false;
}

async function fetchSummary(timeoutSeconds) {
  const req = new Request(
    \`\${APP_URL}/api/widget/summary?date=\${encodeURIComponent(localDate)}&tzOffsetMinutes=\${tzOffset}\`
  );
  req.headers = {
    Authorization: \`Bearer \${WIDGET_TOKEN}\`,
  };
  req.timeoutInterval = timeoutSeconds;
  return await req.loadJSON();
}

// Phase 1: Interactive widget button tap handler (runs locally first, then fast-syncs).
async function handleWidgetAction() {
  const actionId = String(args.widgetAction.id);
  if (actionId === "tap" || actionId === "undo" || actionId === "finish") {
    const cache = loadCache();
    applyOpLocally(cache, { type: actionId, ts: Date.now() });
    saveCache(cache);
    try {
      await syncPendingOps(cache, 2);
    } catch (err) {
      // Offline or slow signal: local state is already saved and will flush automatically later.
    }
  }
  Script.complete();
}

const bgColor = Color.dynamic(new Color("#fcfaf7"), new Color("#211c1a"));
const badgeBg = Color.dynamic(new Color("#faece7"), new Color("#3a2722"));
const textColor = Color.dynamic(new Color("#2b2623"), new Color("#f3ede7"));
const mutedColor = Color.dynamic(new Color("#726861"), new Color("#b3a79e"));
const accentColor = Color.dynamic(new Color("#c96a52"), new Color("#e69a86"));

function formatRelativeTime(iso) {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return \`\${diffMin}m ago\`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return \`\${hrs}h ago\`;
  const days = Math.floor(hrs / 24);
  return \`\${days}d ago\`;
}

function addBadge(parent, label) {
  const pill = parent.addStack();
  pill.backgroundColor = badgeBg;
  pill.cornerRadius = 10;
  pill.setPadding(3, 8, 3, 8);
  const t = pill.addText(label);
  t.font = Font.semiboldSystemFont(11);
  t.textColor = accentColor;
}

function addLiveTimer(parent, active, fontSize, color) {
  const effectiveStartMs = active.startedAtMs + (active.totalPausedMs || 0);
  const timerEl = parent.addDate(new Date(effectiveStartMs));
  timerEl.applyTimerStyle();
  timerEl.font = Font.semiboldSystemFont(fontSize);
  timerEl.textColor = color;
}

async function buildWidget() {
  const widget = new ListWidget();
  widget.url = APP_URL;
  widget.backgroundColor = bgColor;
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  const cache = loadCache();
  const justActed = cache.lastActionAt > 0 && Date.now() - cache.lastActionAt < 5000;

  // Skip redundant network fetch immediately after an interactive button tap (renders in ~0ms).
  if (!justActed) {
    try {
      if (cache.pendingOps.length > 0) {
        await syncPendingOps(cache, 4);
      } else {
        const fresh = await fetchSummary(5);
        if (fresh && !fresh.error) {
          cache.summary = fresh;
          cache.lastSyncedAt = Date.now();
          saveCache(cache);
        }
      }
    } catch (err) {
      // Render gracefully from cached local data when offline.
    }
  }

  const data = cache.summary;
  const family = config.widgetFamily || "medium";
  const canInteract = typeof widget.addButton === "function";
  const pendingCount = cache.pendingOps.length;

  if (!data || data.error) {
    const title = widget.addText("Kick Counter");
    title.font = Font.boldSystemFont(15);
    title.textColor = textColor;
    widget.addSpacer(4);
    const msg = widget.addText(
      data && data.error ? "Token disabled or invalid" : "Offline — tap to open"
    );
    msg.font = Font.systemFont(12);
    msg.textColor = mutedColor;
    return widget;
  }

  const titleName = data.babyName ? \`\${data.babyName}'s Kicks\` : "Kick Counter";
  const weekLabel = data.gestational ? data.gestational.label : "Count-to-10";
  const active = data.activeSession;
  const last = data.lastSession;
  const targetKicks = active ? active.targetKicks : data.targetKicks || 10;

  if (family === "accessoryRectangular") {
    const top = widget.addText(\`\${titleName} • \${weekLabel}\`);
    top.font = Font.semiboldSystemFont(12);
    if (active) {
      const sub = widget.addText(\`Counting: \${active.kicks.length}/\${targetKicks}\`);
      sub.font = Font.systemFont(11);
    } else {
      const sub = widget.addText(
        last
          ? \`Last: \${last.kickCount}/\${last.targetKicks} in \${last.durationLabel}\`
          : "Tap to start counting"
      );
      sub.font = Font.systemFont(11);
    }
    return widget;
  }

  if (family === "small") {
    widget.setPadding(12, 14, 12, 14);
    const topRow = widget.addStack();
    topRow.layoutHorizontally();
    topRow.centerAlignContent();
    addBadge(topRow, weekLabel);
    topRow.addSpacer();
    if (active) {
      addLiveTimer(topRow, active, 11, accentColor);
    }

    widget.addSpacer();

    const countVal = active
      ? \`\${active.kicks.length}/\${targetKicks}\`
      : last
        ? \`0/\${targetKicks}\`
        : "0/10";
    const big = widget.addText(countVal);
    big.font = Font.boldSystemFont(26);
    big.textColor = textColor;

    const sub = widget.addText(
      active
        ? pendingCount > 0
          ? \`Queued (\${pendingCount}) • counting\`
          : "Session active"
        : last
          ? \`Last: \${last.durationLabel} (\${formatRelativeTime(last.startedAt)})\`
          : "Ready to count"
    );
    sub.font = Font.systemFont(10);
    sub.textColor = mutedColor;

    widget.addSpacer(6);

    if (canInteract) {
      widget.addButton(active ? "+1 Kick" : "Start +1", { id: "tap" });
    } else {
      const cta = widget.addText("Tap to count →");
      cta.font = Font.semiboldSystemFont(11);
      cta.textColor = accentColor;
    }
    return widget;
  }

  // Medium (and Large) interactive layout
  widget.setPadding(14, 16, 14, 16);
  const row = widget.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  const left = row.addStack();
  left.layoutVertically();
  addBadge(
    left,
    data.gestational ? \`\${weekLabel} • Tri \${data.gestational.trimester}\` : "Count-to-10"
  );
  left.addSpacer(6);

  const heading = left.addText(titleName);
  heading.font = Font.boldSystemFont(16);
  heading.textColor = textColor;
  left.addSpacer(3);

  if (active) {
    const timerRow = left.addStack();
    timerRow.layoutHorizontally();
    timerRow.centerAlignContent();
    const label = timerRow.addText("Elapsed: ");
    label.font = Font.systemFont(12);
    label.textColor = mutedColor;
    addLiveTimer(timerRow, active, 12, accentColor);
    left.addSpacer(2);

    const statusLine = left.addText(
      pendingCount > 0
        ? \`Saved locally • \${pendingCount} queued\`
        : "Synced • tap +1 Kick on movement"
    );
    statusLine.font = Font.systemFont(11);
    statusLine.textColor = mutedColor;
  } else {
    const todayText = left.addText(
      \`Today: \${data.today.sessionCount} \${data.today.sessionCount === 1 ? "session" : "sessions"}\` +
        (data.today.averageDurationLabel ? \` • Avg \${data.today.averageDurationLabel}\` : "")
    );
    todayText.font = Font.systemFont(12);
    todayText.textColor = mutedColor;
    left.addSpacer(2);

    const lastText = left.addText(
      last
        ? \`Last: \${last.kickCount}/\${last.targetKicks} in \${last.durationLabel} (\${formatRelativeTime(last.startedAt)})\`
        : "Tap +1 Kick to start first session"
    );
    lastText.font = Font.systemFont(11);
    lastText.textColor = mutedColor;
  }

  row.addSpacer();

  const right = row.addStack();
  right.layoutVertically();
  right.backgroundColor = badgeBg;
  right.cornerRadius = 16;
  right.setPadding(10, 12, 10, 12);
  right.centerAlignContent();

  const countText = right.addText(
    active ? \`\${active.kicks.length}/\${targetKicks}\` : \`0/\${targetKicks}\`
  );
  countText.font = Font.boldSystemFont(20);
  countText.textColor = accentColor;
  right.addSpacer(4);

  if (canInteract) {
    right.addButton(active ? "+1 Kick" : "Start +1", { id: "tap" });
    if (active) {
      right.addSpacer(4);
      const controls = right.addStack();
      controls.layoutHorizontally();
      controls.spacing = 6;
      controls.addButton("Undo", { id: "undo" });
      controls.addButton("Done", { id: "finish" });
    }
  } else {
    const tapText = right.addText("Tap to count");
    tapText.font = Font.mediumSystemFont(10);
    tapText.textColor = mutedColor;
  }

  return widget;
}

if (args.widgetAction && args.widgetAction.id) {
  await handleWidgetAction();
} else {
  const widget = await buildWidget();
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}
`;
}
