/**
 * Generates a ready-to-paste iOS Scriptable widget script tailored to the user's server URL and token.
 */
export function generateScriptableWidgetScript(
  appOrigin: string,
  widgetToken: string
): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, "");

  return `// Baby Kick Counter — iOS Home & Lock Screen Widget (Scriptable)
// Tapping the widget opens your Baby Kick Counter app.

const APP_URL = ${JSON.stringify(cleanOrigin)};
const WIDGET_TOKEN = ${JSON.stringify(widgetToken)};

const now = new Date();
const yyyy = now.getFullYear();
const mm = String(now.getMonth() + 1).padStart(2, "0");
const dd = String(now.getDate()).padStart(2, "0");
const localDate = \`\${yyyy}-\${mm}-\${dd}\`;
const tzOffset = now.getTimezoneOffset();

async function fetchSummary() {
  const req = new Request(
    \`\${APP_URL}/api/widget/summary?date=\${encodeURIComponent(localDate)}&tzOffsetMinutes=\${tzOffset}\`
  );
  req.headers = {
    Authorization: \`Bearer \${WIDGET_TOKEN}\`,
  };
  req.timeoutInterval = 10;
  return await req.loadJSON();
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

async function buildWidget() {
  const widget = new ListWidget();
  widget.url = APP_URL;
  widget.backgroundColor = bgColor;
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  let data = null;
  try {
    data = await fetchSummary();
  } catch (err) {
    // Render graceful offline fallback.
  }

  const family = config.widgetFamily || "medium";

  if (!data || data.error) {
    const title = widget.addText("Kick Counter");
    title.font = Font.boldSystemFont(15);
    title.textColor = textColor;
    widget.addSpacer(4);
    const msg = widget.addText(data && data.error ? "Token disabled or invalid" : "Offline — tap to open");
    msg.font = Font.systemFont(12);
    msg.textColor = mutedColor;
    return widget;
  }

  const titleName = data.babyName ? \`\${data.babyName}'s Kicks\` : "Kick Counter";
  const weekLabel = data.gestational ? data.gestational.label : "Count-to-10";
  const last = data.lastSession;

  if (family === "accessoryRectangular") {
    const top = widget.addText(\`\${titleName} • \${weekLabel}\`);
    top.font = Font.semiboldSystemFont(12);
    const sub = widget.addText(
      last
        ? \`Last: \${last.kickCount}/\${last.targetKicks} in \${last.durationLabel}\`
        : "Tap to start counting"
    );
    sub.font = Font.systemFont(11);
    return widget;
  }

  if (family === "small") {
    widget.setPadding(14, 14, 14, 14);
    addBadge(widget, weekLabel);
    widget.addSpacer();
    const big = widget.addText(last ? \`\${last.kickCount}/\${last.targetKicks}\` : "0/10");
    big.font = Font.boldSystemFont(26);
    big.textColor = textColor;
    const sub = widget.addText(
      last ? \`Last: \${last.durationLabel} (\${formatRelativeTime(last.startedAt)})\` : "No sessions yet"
    );
    sub.font = Font.systemFont(11);
    sub.textColor = mutedColor;
    widget.addSpacer(4);
    const cta = widget.addText("Tap to count →");
    cta.font = Font.semiboldSystemFont(11);
    cta.textColor = accentColor;
    return widget;
  }

  // Medium (and Large) layout
  widget.setPadding(16, 18, 16, 18);
  const row = widget.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  const left = row.addStack();
  left.layoutVertically();
  addBadge(left, data.gestational ? \`\${weekLabel} • Tri \${data.gestational.trimester}\` : "Count-to-10");
  left.addSpacer(8);

  const heading = left.addText(titleName);
  heading.font = Font.boldSystemFont(17);
  heading.textColor = textColor;
  left.addSpacer(3);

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
      : "Tap widget to start first session"
  );
  lastText.font = Font.systemFont(12);
  lastText.textColor = mutedColor;

  row.addSpacer();

  const right = row.addStack();
  right.layoutVertically();
  right.backgroundColor = badgeBg;
  right.cornerRadius = 18;
  right.setPadding(12, 14, 12, 14);
  right.centerAlignContent();

  const countText = right.addText(last ? \`\${last.kickCount}/\${last.targetKicks}\` : "Start");
  countText.font = Font.boldSystemFont(18);
  countText.textColor = accentColor;

  const tapText = right.addText("Tap to count");
  tapText.font = Font.mediumSystemFont(10);
  tapText.textColor = mutedColor;

  return widget;
}

const widget = await buildWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
`;
}
