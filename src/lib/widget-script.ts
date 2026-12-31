/**
 * Supported iPhone Scriptable 1.8+ widget layout styles.
 */
export type WidgetLayoutStyle = "ring" | "bar" | "minimal" | "dashboard";

export interface WidgetLayoutOption {
  id: WidgetLayoutStyle;
  name: string;
  recommendedSize: "Medium" | "Small";
  description: string;
}

export const WIDGET_LAYOUT_OPTIONS: readonly WidgetLayoutOption[] = [
  {
    id: "ring",
    name: "Ring + Bar",
    recommendedSize: "Medium",
    description: "Circular progress ring on top with a full-width button bar below.",
  },
  {
    id: "bar",
    name: "Progress Bar",
    recommendedSize: "Medium",
    description: "Large counter and timer above a full-width progress bar and buttons.",
  },
  {
    id: "minimal",
    name: "Minimal",
    recommendedSize: "Small",
    description: "Compact small widget with big count, live timer, and quick +1 tap.",
  },
  {
    id: "dashboard",
    name: "Dashboard",
    recommendedSize: "Medium",
    description: "Today's stats and last session cards above a compact tap bar.",
  },
] as const;

function buildLayoutRenderFunction(style: WidgetLayoutStyle): string {
  if (style === "ring") {
    return `function renderLayout(widget, ctx) {
  const {
    titleName,
    weekLabel,
    active,
    last,
    today,
    targetKicks,
    kickCount,
    progressPct,
    canInteract,
    pendingCount,
  } = ctx;

  widget.setPadding(14, 16, 14, 16);

  // Top row: Circular progress ring on left, title & live timer on right.
  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();

  if (typeof top.addProgress === "function") {
    const ring = top.addProgress(progressPct, {
      style: "circular",
      progressColor: accentColor,
      trackColor: badgeBg,
      thickness: 6,
    });
    ring.size = new Size(58, 58);
    ring.centerAlignContent();
    const ringText = ring.addText(\`\${kickCount}/\${targetKicks}\`);
    ringText.font = Font.boldSystemFont(14);
    ringText.textColor = textColor;
    ringText.minimumScaleFactor = 0.7;
  } else {
    const fallbackRing = top.addStack();
    fallbackRing.size = new Size(58, 58);
    fallbackRing.cornerRadius = 29;
    fallbackRing.backgroundColor = badgeBg;
    fallbackRing.centerAlignContent();
    const ringText = fallbackRing.addText(\`\${kickCount}/\${targetKicks}\`);
    ringText.font = Font.boldSystemFont(14);
    ringText.textColor = accentColor;
  }

  top.addSpacer(14);

  const info = top.addStack();
  info.layoutVertically();

  const headerRow = info.addStack();
  headerRow.layoutHorizontally();
  headerRow.centerAlignContent();
  const heading = headerRow.addText(titleName);
  heading.font = Font.boldSystemFont(16);
  heading.textColor = textColor;
  heading.lineLimit = 1;
  headerRow.addSpacer(8);
  addBadge(headerRow, weekLabel);

  info.addSpacer(5);

  if (active) {
    const metaRow = info.addStack();
    metaRow.layoutHorizontally();
    metaRow.centerAlignContent();
    addLiveTimer(metaRow, active, 13, accentColor);
    const dot = metaRow.addText(
      pendingCount > 0 ? \`  •  Queued (\${pendingCount})\` : "  •  Synced"
    );
    dot.font = Font.systemFont(12);
    dot.textColor = mutedColor;
  } else {
    const summaryText = info.addText(
      last
        ? \`Today: \${today.sessionCount}  •  Last: \${last.durationLabel}\`
        : \`Today: \${today.sessionCount} sessions  •  Ready\`
    );
    summaryText.font = Font.systemFont(12);
    summaryText.textColor = mutedColor;
    summaryText.lineLimit = 1;
  }

  widget.addSpacer();

  // Bottom row: Full-width action buttons.
  const actions = widget.addStack();
  actions.layoutHorizontally();
  actions.centerAlignContent();

  if (canInteract) {
    if (active) {
      actions.addButton("Undo", { id: "undo" });
      actions.addSpacer();
      actions.addButton("Done", { id: "finish" });
      actions.addSpacer();
      actions.addButton("+1 Kick", { id: "tap" });
    } else {
      const hint = actions.addText(
        last ? \`Last: \${formatRelativeTime(last.startedAt)}\` : "Tap +1 to begin"
      );
      hint.font = Font.systemFont(11);
      hint.textColor = mutedColor;
      actions.addSpacer();
      actions.addButton("+1 Kick", { id: "tap" });
    }
  } else {
    const cta = actions.addText("Tap to open counter →");
    cta.font = Font.semiboldSystemFont(12);
    cta.textColor = accentColor;
  }
}`;
  }

  if (style === "bar") {
    return `function renderLayout(widget, ctx) {
  const {
    titleName,
    weekLabel,
    active,
    last,
    today,
    targetKicks,
    kickCount,
    progressPct,
    canInteract,
    pendingCount,
  } = ctx;

  widget.setPadding(14, 16, 14, 16);

  // Top row: Title left, gestational badge right.
  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  const heading = top.addText(titleName);
  heading.font = Font.boldSystemFont(15);
  heading.textColor = textColor;
  heading.lineLimit = 1;
  top.addSpacer();
  addBadge(top, weekLabel);

  widget.addSpacer(6);

  // Middle row: Large counter left, live timer or last session right.
  const mid = widget.addStack();
  mid.layoutHorizontally();
  mid.centerAlignContent();
  const countText = mid.addText(\`\${kickCount} / \${targetKicks}\`);
  countText.font = Font.boldSystemFont(24);
  countText.textColor = textColor;
  mid.addSpacer();
  if (active) {
    if (pendingCount > 0) {
      const q = mid.addText(\`Queued (\${pendingCount}) • \`);
      q.font = Font.systemFont(11);
      q.textColor = mutedColor;
    }
    addLiveTimer(mid, active, 15, accentColor);
  } else {
    const idleInfo = mid.addText(
      last ? \`Last: \${last.durationLabel}\` : \`Today: \${today.sessionCount}\`
    );
    idleInfo.font = Font.mediumSystemFont(13);
    idleInfo.textColor = mutedColor;
  }

  widget.addSpacer(6);

  // Full-width linear progress bar.
  if (typeof widget.addProgress === "function") {
    const bar = widget.addProgress(progressPct, {
      style: "linear",
      progressColor: accentColor,
      trackColor: badgeBg,
      thickness: 7,
    });
    bar.size = new Size(0, 8);
  }

  widget.addSpacer();

  // Bottom row: Balanced action strip.
  const actions = widget.addStack();
  actions.layoutHorizontally();
  actions.centerAlignContent();

  if (canInteract) {
    if (active) {
      actions.addButton("Undo", { id: "undo" });
      actions.addSpacer();
      actions.addButton("Done", { id: "finish" });
      actions.addSpacer();
      actions.addButton("+1 Kick", { id: "tap" });
    } else {
      const hint = actions.addText(
        pendingCount > 0
          ? \`Queued (\${pendingCount})\`
          : \`Today: \${today.sessionCount} \${today.sessionCount === 1 ? "session" : "sessions"}\`
      );
      hint.font = Font.systemFont(11);
      hint.textColor = mutedColor;
      actions.addSpacer();
      actions.addButton("+1 Kick", { id: "tap" });
    }
  } else {
    const cta = actions.addText("Tap to open counter →");
    cta.font = Font.semiboldSystemFont(12);
    cta.textColor = accentColor;
  }
}`;
  }

  if (style === "minimal") {
    return `function renderLayout(widget, ctx) {
  const {
    weekLabel,
    active,
    last,
    targetKicks,
    kickCount,
    canInteract,
    pendingCount,
  } = ctx;

  widget.setPadding(12, 14, 12, 14);

  // Top row: Gestational pill left, live timer right.
  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  addBadge(top, weekLabel);
  top.addSpacer();
  if (active) {
    addLiveTimer(top, active, 12, accentColor);
  }

  widget.addSpacer();

  // Center: Large count and calm status line.
  const center = widget.addStack();
  center.layoutVertically();
  center.centerAlignContent();
  const countRow = center.addStack();
  countRow.addSpacer();
  const big = countRow.addText(\`\${kickCount} / \${targetKicks}\`);
  big.font = Font.boldSystemFont(26);
  big.textColor = textColor;
  countRow.addSpacer();

  const statusRow = center.addStack();
  statusRow.addSpacer();
  const sub = statusRow.addText(
    active
      ? pendingCount > 0
        ? \`Queued (\${pendingCount})\`
        : "Counting"
      : last
        ? \`Last: \${last.durationLabel}\`
        : "Ready"
  );
  sub.font = Font.systemFont(11);
  sub.textColor = mutedColor;
  statusRow.addSpacer();

  widget.addSpacer();

  // Bottom row: Quick tap controls.
  const actions = widget.addStack();
  actions.layoutHorizontally();
  actions.centerAlignContent();

  if (canInteract) {
    if (active) {
      actions.addButton("Undo", { id: "undo" });
      actions.addSpacer();
      actions.addButton("+1", { id: "tap" });
    } else {
      actions.addSpacer();
      actions.addButton("+1 Kick", { id: "tap" });
      actions.addSpacer();
    }
  } else {
    actions.addSpacer();
    const cta = actions.addText("Tap to count →");
    cta.font = Font.semiboldSystemFont(11);
    cta.textColor = accentColor;
    actions.addSpacer();
  }
}`;
  }

  // "dashboard" style
  return `function renderLayout(widget, ctx) {
  const {
    weekLabel,
    trimesterLabel,
    active,
    last,
    today,
    targetKicks,
    kickCount,
    canInteract,
    pendingCount,
  } = ctx;

  widget.setPadding(12, 16, 12, 16);

  // Top row: Week/trimester badge left, live timer right.
  const top = widget.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  addBadge(top, trimesterLabel ? \`\${weekLabel} • \${trimesterLabel}\` : weekLabel);
  top.addSpacer();
  if (pendingCount > 0) {
    const q = top.addText(\`Queued (\${pendingCount})\${active ? " • " : ""}\`);
    q.font = Font.systemFont(11);
    q.textColor = mutedColor;
  }
  if (active) {
    addLiveTimer(top, active, 13, accentColor);
  }

  widget.addSpacer(8);

  // Middle row: Two side-by-side stat tiles.
  const stats = widget.addStack();
  stats.layoutHorizontally();
  stats.spacing = 8;

  const todayCard = stats.addStack();
  todayCard.layoutVertically();
  todayCard.backgroundColor = badgeBg;
  todayCard.cornerRadius = 12;
  todayCard.setPadding(7, 10, 7, 10);
  const todayLabel = todayCard.addText("Today");
  todayLabel.font = Font.mediumSystemFont(10);
  todayLabel.textColor = mutedColor;
  todayCard.addSpacer(2);
  const todayVal = todayCard.addText(
    \`\${today.sessionCount} \${today.sessionCount === 1 ? "session" : "sessions"}\` +
      (today.averageDurationLabel ? \` • \${today.averageDurationLabel}\` : "")
  );
  todayVal.font = Font.semiboldSystemFont(12);
  todayVal.textColor = textColor;
  todayVal.lineLimit = 1;
  todayVal.minimumScaleFactor = 0.8;

  const lastCard = stats.addStack();
  lastCard.layoutVertically();
  lastCard.backgroundColor = badgeBg;
  lastCard.cornerRadius = 12;
  lastCard.setPadding(7, 10, 7, 10);
  const lastLabel = lastCard.addText("Last");
  lastLabel.font = Font.mediumSystemFont(10);
  lastLabel.textColor = mutedColor;
  lastCard.addSpacer(2);
  const lastVal = lastCard.addText(
    last ? \`\${last.kickCount}/\${last.targetKicks} in \${last.durationLabel}\` : "No sessions yet"
  );
  lastVal.font = Font.semiboldSystemFont(12);
  lastVal.textColor = textColor;
  lastVal.lineLimit = 1;
  lastVal.minimumScaleFactor = 0.8;

  widget.addSpacer();

  // Bottom row: Count on left, Undo + "+1 Kick" on right.
  const actions = widget.addStack();
  actions.layoutHorizontally();
  actions.centerAlignContent();

  const countText = actions.addText(\`\${kickCount}/\${targetKicks}\`);
  countText.font = Font.boldSystemFont(19);
  countText.textColor = textColor;

  actions.addSpacer();

  if (canInteract) {
    if (active) {
      actions.addButton("Undo", { id: "undo" });
      actions.addSpacer(8);
    }
    actions.addButton("+1 Kick", { id: "tap" });
  } else {
    const cta = actions.addText("Tap to count →");
    cta.font = Font.semiboldSystemFont(11);
    cta.textColor = accentColor;
  }
}`;
}

/**
 * Generates a dedicated, ready-to-paste iOS Scriptable 1.8+ interactive widget script
 * for the selected layout style with local-first caching, offline tap queue, and live timer.
 */
export function generateScriptableWidgetScript(
  appOrigin: string,
  widgetToken: string,
  style: WidgetLayoutStyle = "ring"
): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, "");
  const selectedOption =
    WIDGET_LAYOUT_OPTIONS.find((item) => item.id === style) ?? WIDGET_LAYOUT_OPTIONS[0];
  const presentCall =
    selectedOption.recommendedSize === "Small"
      ? "await widget.presentSmall();"
      : "await widget.presentMedium();";
  const layoutRenderer = buildLayoutRenderFunction(selectedOption.id);

  return `// Baby Kick Counter — Interactive iOS Widget (${selectedOption.name} • ${selectedOption.recommendedSize})
// Requires Scriptable 1.8+ on iOS 17+.
// Tap "+1 Kick" directly on your Home Screen to count without opening the app.

const APP_URL = ${JSON.stringify(cleanOrigin)};
const WIDGET_TOKEN = ${JSON.stringify(widgetToken)};
const WIDGET_STYLE = ${JSON.stringify(selectedOption.id)};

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

function applyOpToSummary(existingSummary, op) {
  const summary = existingSummary || {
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
    const kickId = op.id || \`k_\${op.ts}\`;
    if (active && active.kicks.some((k) => k.id === kickId || k.recordedAtMs === op.ts)) {
      return summary;
    }

    if (!active) {
      active = {
        id: \`local_\${op.ts}\`,
        startedAtMs: op.ts,
        pausedAtMs: null,
        totalPausedMs: 0,
        targetKicks,
        kicks: [{ id: kickId, sequenceNumber: 1, recordedAtMs: op.ts, elapsedMs: 0 }],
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
            id: kickId,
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
  return summary;
}

function applyOpLocally(cache, op) {
  cache.summary = applyOpToSummary(cache.summary, op);
  cache.pendingOps.push(op);
  cache.lastActionAt = Date.now();
  return cache;
}

async function syncPendingOps(timeoutSeconds) {
  const initialCache = loadCache();
  if (!initialCache.pendingOps || initialCache.pendingOps.length === 0) return false;

  const opsToSend = initialCache.pendingOps.slice();
  const sentIds = new Set(opsToSend.map((o) => o.id));

  const req = new Request(\`\${APP_URL}/api/widget/action\`);
  req.method = "POST";
  req.headers = {
    Authorization: \`Bearer \${WIDGET_TOKEN}\`,
    "Content-Type": "application/json",
  };
  req.body = JSON.stringify({
    ops: opsToSend,
    date: localDate,
    tzOffsetMinutes: tzOffset,
  });
  req.timeoutInterval = timeoutSeconds;
  const res = await req.loadJSON();
  if (res && res.summary && !res.error) {
    // Re-read cache from disk so rapid back-to-back taps are never wiped out by an older response.
    const latest = loadCache();
    const remainingOps = latest.pendingOps.filter((o) => !sentIds.has(o.id));
    let mergedSummary = res.summary;
    for (const rem of remainingOps) {
      mergedSummary = applyOpToSummary(mergedSummary, rem);
    }
    latest.summary = mergedSummary;
    latest.pendingOps = remainingOps;
    latest.lastSyncedAt = Date.now();
    latest.lastActionAt = Date.now();
    saveCache(latest);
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
    const nowTs = Date.now();
    const op = {
      id: \`w_\${nowTs}_\${Math.random().toString(36).slice(2, 8)}\`,
      type: actionId,
      ts: nowTs,
    };
    applyOpLocally(cache, op);
    saveCache(cache);
    try {
      await syncPendingOps(6);
    } catch (err) {
      // Offline or slow signal: local state is saved and will auto-flush on render or next tap.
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

${layoutRenderer}

async function buildWidget() {
  const widget = new ListWidget();
  widget.url = APP_URL;
  widget.backgroundColor = bgColor;
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  const initialCache = loadCache();
  const justActed =
    initialCache.lastActionAt > 0 && Date.now() - initialCache.lastActionAt < 5000;

  // Always retry flushing queued ops if any remain; otherwise skip redundant fetch right after a tap.
  if (initialCache.pendingOps.length > 0) {
    try {
      await syncPendingOps(6);
    } catch (err) {
      // Render gracefully from cached local data when offline.
    }
  } else if (!justActed) {
    try {
      const fresh = await fetchSummary(6);
      if (fresh && !fresh.error) {
        const latest = loadCache();
        if (latest.pendingOps.length === 0) {
          latest.summary = fresh;
          latest.lastSyncedAt = Date.now();
          saveCache(latest);
        }
      }
    } catch (err) {
      // Render gracefully from cached local data when offline.
    }
  }

  const cache = loadCache();
  const data = cache.summary;
  const family = config.widgetFamily || "${selectedOption.recommendedSize.toLowerCase()}";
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
  const trimesterLabel = data.gestational ? \`Tri \${data.gestational.trimester}\` : null;
  const active = data.activeSession;
  const last = data.lastSession;
  const targetKicks = active ? active.targetKicks : data.targetKicks || 10;
  const kickCount = active ? active.kicks.length : 0;
  const progressPct = Math.min(100, Math.round((kickCount / Math.max(1, targetKicks)) * 100));

  if (family === "accessoryRectangular") {
    const top = widget.addText(\`\${titleName} • \${weekLabel}\`);
    top.font = Font.semiboldSystemFont(12);
    if (active) {
      const sub = widget.addText(\`Counting: \${kickCount}/\${targetKicks}\`);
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

  renderLayout(widget, {
    titleName,
    weekLabel,
    trimesterLabel,
    active,
    last,
    today: data.today || { sessionCount: 0, averageDurationLabel: null },
    targetKicks,
    kickCount,
    progressPct,
    canInteract,
    pendingCount,
    style: WIDGET_STYLE,
  });

  return widget;
}

if (args.widgetAction && args.widgetAction.id) {
  await handleWidgetAction();
} else {
  const widget = await buildWidget();
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    ${presentCall}
  }
  Script.complete();
}
`;
}
