const ICONS = window.CALLIDUS_ICONS || {};

const HOME_PAGES_BASE = [
  {
    name: "Everyday",
    apps: [
      { id: "phone", label: "Phone", cat: "everyday" },
      { id: "messages", label: "Messages", cat: "everyday" },
      { id: "contacts", label: "Contacts", cat: "everyday" },
      { id: "mail", label: "Mail", cat: "everyday" },
      { id: "camera", label: "Camera", cat: "everyday" },
      { id: "photos", label: "Photos", cat: "everyday" },
      { id: "calendar", label: "Calendar", cat: "everyday" },
      { id: "clock", label: "Clock", cat: "everyday" },
      { id: "calculator", label: "Calculator", cat: "everyday" },
      { id: "maps", label: "Maps", cat: "everyday" },
      { id: "weather", label: "Weather", cat: "everyday" },
      { id: "music", label: "Music", cat: "everyday" },
    ],
  },
  {
    name: "Privacy",
    apps: [
      { id: "shield", label: "Shield", cat: "privacy", accent: true },
      { id: "mixnet", label: "Mixnet", cat: "privacy" },
      { id: "radios", label: "Radios", cat: "privacy" },
      { id: "sensors", label: "Sensors", cat: "privacy" },
      { id: "vault", label: "Vault", cat: "privacy" },
      { id: "sanitizer", label: "Sanitizer", cat: "privacy" },
      { id: "memory", label: "Memory", cat: "privacy" },
      { id: "passwords", label: "Passwords", cat: "privacy" },
      { id: "files", label: "Files", cat: "everyday" },
      { id: "voice", label: "Voice", cat: "everyday" },
      { id: "tasks", label: "Tasks", cat: "everyday" },
      { id: "store", label: "App Store", cat: "privacy" },
      { id: "terminal", label: "Terminal", cat: "privacy" },
      { id: "settings", label: "Settings", cat: "privacy" },
    ],
  },
];

const BUILTIN_APPS = HOME_PAGES_BASE.flatMap((p) => p.apps).concat([
  { id: "browser", label: "Browser", cat: "everyday" },
  { id: "playstore", label: "Play Store", cat: "android" },
  { id: "permissions", label: "Permissions", cat: "privacy" },
]);

const APP_LABELS = Object.fromEntries(BUILTIN_APPS.map((a) => [a.id, a.label]));

const MODE_LABELS = {
  offline: "Offline Only",
  three_hop: "3-Hop Onion",
  mixnet_chaff: "Mixnet + Chaff",
  stealth_bridge: "Stealth Bridge",
};

const PREFS_KEY = "callidus_ui_prefs_v1";
const DEFAULT_PREFS = {
  themeLight: false,
  clockStyle: "default",
  gridMode: "4x3",
  navMode: "gesture",
  edgeEnabled: true,
  showNetSpeed: true,
  quickExpandedSliders: false,
  quickCompactMedia: false,
  quickShowDarkStandalone: true,
  iconScale: 1,
  wallpaperDim: 0.12,
  colorHarmony: "emerald",
  wallpaperPreset: "obsidian",
  batteryStyle: "percentage",
  lockedApps: [],
  hiddenApps: [],
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      lockedApps: Array.isArray(parsed.lockedApps) ? parsed.lockedApps : [],
      hiddenApps: Array.isArray(parsed.hiddenApps) ? parsed.hiddenApps : [],
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

let prefs = loadPrefs();
let osState = null;
let currentTab = "compare";
let shieldTab = "sandboxes";
let settingsView = "main";
let homePage = 0;
let recentApps = [];
let currentAudit = [];
let currentPin = "";
let pendingHwChallenge = "";
let lastBrowserResult = null;
let lastSanitizeResult = null;
let lastProbeResult = null;
let lastFsMessage = "";
let shadeTab = "quick";
let shadeCustomOpen = false;
let drawerCat = "all";
let drawerQuery = "";
let finderQuery = "";
let nowBarMode = 0; // 0: shield, 1: media, 2: call/timer
let pendingUnlockAppId = null;
let activeAppId = null;
let bootStarted = false;
let pollTick = 0;
let memTab = "runtime";
let selectedBuildTarget = "shiba";
let selectedBuildFileId = "kernel-config";
let cachedPlatformArtifacts = null;
let lastAvbPreview = null;
let permTab = "requests";
let settingsQuery = "";
let expandedNotifGroups = new Set(["Shield", "Messages", "Mail", "Battery Saver"]);
let cpuWorkloadPct = 38;
let cpuAmbientC = 24;
let cpuFreqHistory = [1.4, 1.55, 1.62, 1.48, 1.7, 1.64, 1.58, 1.75, 1.68, 1.6, 1.72, 1.66];
let cpuVizTimer = null;
let recentScrubIndex = 0;
let packetFilterDir = "";
let dmesgSubFilter = "";
let latestPanicReport = null;
let passwordsUnlocked = false;
let passwordsSearchQuery = "";
let passwordsCategory = "All";
let revealedPasswordIds = new Set();
let passwordsCopiedId = null;
let passwordsCopiedTimeout = null;
let glassWidgetIdx = 0;
let selectedCircuitNodeIdx = 1;
let pqDraftMessage = "Verified session key material · quantum-safe handoff";
let lastPqVerifyResult = null;
let vendorCheckTarget = "shiba";
let lastVendorCheck = null;
let vendorCheckLoading = false;
let sensorVizTimer = null;
let sensorPaused = false;
let gyroHistory = [];
let luxHistory = [];
let lastSensorSample = null;
let auditTimelineFilter = "all";
let auditTimelineHour = null;
let backupStatusMsg = "";
let backupStatusError = false;
let passwordsShowAddModal = false;
let passwordsShowGen = false;
let genLength = 20;
let genUpper = true;
let genNumbers = true;
let genSymbols = true;
let genResult = "";
let passwordsTotpTimer = null;

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `HTTP ${res.status}`);
    err.payload = data;
    throw err;
  }
  return data;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Converts a polyline array [[x, y], ...] into a smooth SVG cubic Bezier path
 * using Catmull-Rom tangent interpolation with monotonic X clamping and optional Y bounds.
 */
function buildSmoothSplinePath(pts, tension = 0.19, clampRange = null) {
  if (!Array.isArray(pts) || pts.length === 0) return "";
  if (pts.length === 1) {
    return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  }
  if (pts.length === 2) {
    return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`;
  }
  const clampY = (y) => (clampRange ? Math.max(clampRange[0], Math.min(clampRange[1], y)) : y);
  let d = `M${pts[0][0].toFixed(1)},${clampY(pts[0][1]).toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;

    const minX = Math.min(p1[0], p2[0]);
    const maxX = Math.max(p1[0], p2[0]);
    const cp1x = Math.max(minX, Math.min(maxX, p1[0] + (p2[0] - p0[0]) * tension));
    const cp1y = clampY(p1[1] + (p2[1] - p0[1]) * tension);
    const cp2x = Math.max(minX, Math.min(maxX, p2[0] - (p3[0] - p1[0]) * tension));
    const cp2y = clampY(p2[1] - (p3[1] - p1[1]) * tension);
    const ex = p2[0];
    const ey = clampY(p2[1]);
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
  }
  return d;
}

function buildSmoothAreaPath(pts, baselineY, tension = 0.19, clampRange = null) {
  if (!Array.isArray(pts) || pts.length === 0) return "";
  const spline = buildSmoothSplinePath(pts, tension, clampRange);
  const firstX = pts[0][0].toFixed(1);
  const lastX = pts[pts.length - 1][0].toFixed(1);
  const base = baselineY.toFixed(1);
  return `${spline} L${lastX},${base} L${firstX},${base} Z`;
}

function getInstalledAndroidApps() {
  return osState?.phone?.installedAndroidApps || [];
}

function getAppDisplayLabel(appId) {
  if (appId.startsWith("android:")) {
    const pkgId = appId.slice("android:".length);
    const found = getInstalledAndroidApps().find((a) => a.id === pkgId);
    return found ? found.name : pkgId;
  }
  return APP_LABELS[appId] || appId;
}

function getHomePages() {
  const androidApps = getInstalledAndroidApps().map((a) => ({
    id: `android:${a.id}`,
    label: a.name,
    cat: "android",
    color: a.color || "#0ea5e9",
    isAndroid: true,
    initial: (a.name || "A").slice(0, 1).toUpperCase(),
  }));
  return [
    HOME_PAGES_BASE[0],
    HOME_PAGES_BASE[1],
    {
      name: "Android",
      apps: [
        { id: "playstore", label: "Play Store", cat: "android" },
        ...androidApps,
      ],
    },
  ];
}

function getAllSearchableApps() {
  const androidEntries = getInstalledAndroidApps().map((a) => ({
    id: `android:${a.id}`,
    label: a.name,
    cat: "android",
    color: a.color || "#0ea5e9",
    isAndroid: true,
    initial: (a.name || "A").slice(0, 1).toUpperCase(),
    subtitle: `${a.developer} · ${a.source}`,
  }));
  return [...BUILTIN_APPS, ...androidEntries];
}

function buildAppIconBox(app) {
  const box = el("span", `icon-box${app.accent ? " accent" : ""}`);
  if (app.isAndroid) {
    box.style.background = `linear-gradient(145deg, ${app.color || "#0ea5e9"}, #0f172a)`;
    box.style.fontWeight = "800";
    box.style.fontSize = "19px";
    box.textContent = app.initial || "A";
  } else {
    box.dataset.app = app.id;
    box.innerHTML = ICONS[app.id] || ICONS.android || "";
  }
  if (prefs.lockedApps.includes(app.id)) {
    const lockTag = el("span", "", "");
    lockTag.style.position = "absolute";
    lockTag.style.right = "10px";
    lockTag.style.top = "2px";
    lockTag.style.width = "14px";
    lockTag.style.height = "14px";
    lockTag.style.borderRadius = "50%";
    lockTag.style.background = "var(--oui-blue)";
    lockTag.style.color = "#ffffff";
    lockTag.style.display = "flex";
    lockTag.style.alignItems = "center";
    lockTag.style.justifyContent = "center";
    lockTag.style.fontSize = "8px";
    lockTag.textContent = "L";
    lockTag.title = "Protected by App Lock";
    box.appendChild(lockTag);
  }
  return box;
}

function applyUiPrefs() {
  const frame = document.getElementById("phoneFrame");
  document.body.classList.toggle("theme-light", Boolean(prefs.themeLight));
  const themeBtn = document.getElementById("toggleThemeBtn");
  if (themeBtn) themeBtn.textContent = prefs.themeLight ? "Dark Theme" : "Light Theme";
  const darkSub = document.getElementById("shadeDarkSub");
  if (darkSub) darkSub.textContent = prefs.themeLight ? "Off" : "On";

  frame.dataset.clockStyle = prefs.clockStyle || "default";
  frame.dataset.grid = prefs.gridMode || "4x3";
  frame.classList.toggle("nav-3btn", prefs.navMode === "3btn");

  const edgeHandle = document.getElementById("edgeHandle");
  if (edgeHandle) edgeHandle.classList.toggle("hidden", !prefs.edgeEnabled);
  if (!prefs.edgeEnabled) {
    closeEdgePanel();
  }

  const speedEl = document.getElementById("statusNetSpeed");
  if (speedEl) speedEl.classList.toggle("hidden", !prefs.showNetSpeed);

  const slidersWrap = document.getElementById("shadeSlidersWrap");
  if (slidersWrap) slidersWrap.classList.toggle("expanded", Boolean(prefs.quickExpandedSliders));

  const darkBtn = document.getElementById("shadeDarkBtn");
  if (darkBtn) darkBtn.classList.toggle("hidden", !prefs.quickShowDarkStandalone);

  const mediaCard = document.getElementById("shadeMediaCard");
  if (mediaCard) mediaCard.classList.toggle("compact", Boolean(prefs.quickCompactMedia));

  frame.style.setProperty("--icon-scale", String(prefs.iconScale ?? 1));
  frame.style.setProperty("--wallpaper-dim", prefs.themeLight ? "0" : String(prefs.wallpaperDim ?? 0.12));

  const harmonies = {
    emerald: { accent: "#10b981", soft: "rgba(16, 185, 129, 0.18)", ink: "#022c22", primary: "#10b981" },
    cyan: { accent: "#38bdf8", soft: "rgba(56, 189, 248, 0.18)", ink: "#082f49", primary: "#0284c7" },
    violet: { accent: "#a855f7", soft: "rgba(168, 85, 247, 0.18)", ink: "#3b0764", primary: "#7e22ce" },
    amber: { accent: "#f59e0b", soft: "rgba(245, 158, 11, 0.18)", ink: "#451a03", primary: "#d97706" },
    rose: { accent: "#f43f5e", soft: "rgba(244, 63, 94, 0.18)", ink: "#4c0519", primary: "#e11d48" },
  };
  const curHarmony = harmonies[prefs.colorHarmony] || harmonies.emerald;
  frame.style.setProperty("--accent", curHarmony.accent);
  frame.style.setProperty("--accent-soft", curHarmony.soft);
  frame.style.setProperty("--accent-ink", curHarmony.ink);
  frame.style.setProperty("--oui-blue", curHarmony.primary);

  const wallpapers = {
    obsidian: 'radial-gradient(ellipse at 80% 20%, rgba(56, 189, 248, 0.28) 0%, transparent 60%), radial-gradient(ellipse at 20% 80%, rgba(168, 85, 247, 0.22) 0%, transparent 60%), #070b14',
    "emerald-aurora": 'radial-gradient(ellipse at 50% 15%, rgba(16, 185, 129, 0.35) 0%, transparent 65%), radial-gradient(ellipse at 80% 90%, rgba(6, 95, 70, 0.3) 0%, transparent 70%), #03150d',
    "cyber-azure": 'radial-gradient(ellipse at 20% 20%, rgba(14, 165, 233, 0.38) 0%, transparent 65%), radial-gradient(ellipse at 85% 85%, rgba(30, 58, 138, 0.35) 0%, transparent 70%), #040c1a',
    "solar-dusk": 'radial-gradient(ellipse at 70% 30%, rgba(245, 158, 11, 0.35) 0%, transparent 65%), radial-gradient(ellipse at 20% 80%, rgba(244, 63, 94, 0.3) 0%, transparent 70%), #140807',
  };
  const curWp = wallpapers[prefs.wallpaperPreset] || wallpapers.obsidian;
  frame.style.setProperty("--phone-wallpaper", curWp);

  updateNetSpeed();
}

function updateNetSpeed() {
  const elSpeed = document.getElementById("statusNetSpeed");
  if (!elSpeed || !prefs.showNetSpeed) return;
  if (!osState) {
    elSpeed.textContent = "0 KB/s";
    return;
  }
  const browserPolicy = osState.policies.find((p) => p.appId === "anon-browser");
  if (browserPolicy?.mode === "offline" || (osState.radios.basebandIsolated && osState.radios.wifiProbeBlock && !osState.coverChaffEnabled)) {
    elSpeed.textContent = "0 KB/s";
    return;
  }
  const base = osState.coverChaffEnabled ? 14 : 2;
  const jitter = Math.floor(Math.random() * (osState.coverChaffEnabled ? 22 : 9));
  elSpeed.textContent = `${base + jitter} KB/s`;
}

function applyState(snapshot) {
  if (!snapshot) return;
  osState = snapshot;
  updateIndicators();
  renderHomePagerAndGrid();
  renderWorkbench();
  if (!document.getElementById("drawerOverlay").classList.contains("hidden")) {
    renderDrawerGrid();
  }
  if (!document.getElementById("edgePanel").classList.contains("hidden")) {
    renderEdgePanel();
  }
}

function updateClock() {
  const now = new Date();
  const t = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const d = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  document.getElementById("statusClock").textContent = t;
  document.getElementById("lockTime").textContent = t;
  document.getElementById("lockDate").textContent = d;
}

function getPrivacyAlertItems() {
  if (!osState) return [];
  const alerts = [];
  const activeSensors = Object.entries(osState.sensors).filter(([, on]) => on).map(([k]) => k);
  if (activeSensors.length) {
    alerts.push(`Sensor active: ${activeSensors.join(", ")}`);
  }
  if (!osState.radios.basebandIsolated) {
    alerts.push("Cellular baseband online");
  }
  const unsigned = getInstalledAndroidApps().filter((a) => !a.signed);
  if (unsigned.length) {
    alerts.push(`${unsigned.length} unsigned APK sandboxed`);
  }
  if (osState.phone?.quickToggles?.batterySaver && !osState.coverChaffEnabled) {
    alerts.push("Battery Saver paused mixnet chaff");
  }
  return alerts;
}

function renderLockWidgets() {
  const row = document.getElementById("lockWidgetsRow");
  if (!row) return;
  clearNode(row);
  if (!osState) return;
  const weather = osState.phone?.weather;
  const temp = weather?.temp !== undefined ? `${weather.temp}°` : "18°";
  const anySensor = Object.values(osState.sensors).some(Boolean);
  const widgets = [
    [temp, weather?.city || "Local"],
    [anySensor ? "Warn" : "Safe", anySensor ? "Sensor On" : "Shield"],
    ["98%", "Battery"],
  ];
  widgets.forEach(([val, lbl]) => {
    const chip = el("div", "lock-widget-mini");
    chip.append(document.createTextNode(val), el("small", "", lbl));
    row.appendChild(chip);
  });
}

function updateNowBar() {
  const titleEl = document.getElementById("nowBarTitle");
  const subEl = document.getElementById("nowBarSub");
  const actionBtn = document.getElementById("nowBarActionBtn");
  if (!titleEl || !subEl || !actionBtn) return;

  const media = typeof window.getCallidusMediaMeta === "function" ? window.getCallidusMediaMeta() : null;
  if (nowBarMode === 2 && media?.callActive) {
    titleEl.textContent = `Call · ${media.callName}`;
    subEl.textContent = `${media.callTime} · Encrypted`;
    actionBtn.textContent = "Next";
    return;
  }
  if (nowBarMode === 2 && media?.timerRunning) {
    titleEl.textContent = `Timer · ${media.timerLeft}`;
    subEl.textContent = "On-device countdown";
    actionBtn.textContent = "Next";
    return;
  }
  if (nowBarMode === 1 && media) {
    titleEl.textContent = media.title;
    subEl.textContent = `${media.playing ? "Playing" : "Paused"} · ${media.artist}`;
    actionBtn.textContent = media.playing ? "Pause" : "Play";
    return;
  }
  const browserPolicy = osState?.policies?.find((p) => p.appId === "anon-browser");
  const hopLabel = browserPolicy?.mode === "offline" ? "Offline" : `${browserPolicy?.hops.length || 3}-Hop`;
  titleEl.textContent = osState?.persona === "decoy" ? "Decoy Active" : "Shield Active";
  subEl.textContent = `${hopLabel} · ${osState?.amnesicMode ? "Amnesic" : "Standard"}`;
  actionBtn.textContent = "Next";
  const expandSheet = document.getElementById("nowBarExpandSheet");
  if (expandSheet && !expandSheet.classList.contains("hidden")) {
    renderNowBarExpandSheet();
  }
}

function parseMmSs(str) {
  if (!str || typeof str !== "string") return 0;
  const parts = str.split(":").map((n) => Number(n) || 0);
  return parts.length === 2 ? parts[0] * 60 + parts[1] : 0;
}

function renderNowBarExpandSheet() {
  const sheet = document.getElementById("nowBarExpandSheet");
  const titleEl = document.getElementById("nowBarExpandTitle");
  const body = document.getElementById("nowBarExpandBody");
  if (!sheet || !titleEl || !body) return;
  clearNode(body);

  const media = typeof window.getCallidusMediaMeta === "function" ? window.getCallidusMediaMeta() : null;
  if (nowBarMode === 1 && media) {
    titleEl.textContent = "Now Playing";
    const info = el("div", "", "");
    info.append(
      el("strong", "", media.title),
      el("div", "sub", `${media.artist} · ${media.playing ? "Playing" : "Paused"}`)
    );
    const total = Math.max(1, parseMmSs(media.duration));
    const cur = Math.min(total, parseMmSs(media.progress));
    const pct = Math.round((cur / total) * 100);
    const track = el("div", "nowbar-progress-track");
    const fill = el("div", "nowbar-progress-fill");
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    const times = el("div", "row");
    times.append(el("small", "", media.progress), el("small", "", media.duration));

    const ctrlRow = el("div", "btn-row");
    const prevBtn = el("button", "btn btn-secondary btn-compact", "Prev");
    prevBtn.type = "button";
    prevBtn.onclick = () => {
      triggerHaptic(8);
      window.controlCallidusMedia?.("prev");
      updateNowBar();
    };
    const playBtn = el("button", "btn btn-primary btn-compact", media.playing ? "Pause" : "Play");
    playBtn.type = "button";
    playBtn.onclick = () => {
      triggerHaptic(10);
      window.controlCallidusMedia?.("toggle");
      updateNowBar();
    };
    const nextBtn = el("button", "btn btn-secondary btn-compact", "Next");
    nextBtn.type = "button";
    nextBtn.onclick = () => {
      triggerHaptic(8);
      window.controlCallidusMedia?.("next");
      updateNowBar();
    };
    ctrlRow.append(prevBtn, playBtn, nextBtn);
    body.append(info, track, times, ctrlRow);
    return;
  }

  if (nowBarMode === 2 && (media?.callActive || media?.timerRunning)) {
    if (media.callActive) {
      titleEl.textContent = "Encrypted Call";
      body.append(
        el("strong", "", media.callName),
        el("div", "sub", `${media.callTime} · End-to-end sealed audio`)
      );
      const track = el("div", "nowbar-progress-track");
      const fill = el("div", "nowbar-progress-fill");
      fill.style.width = "100%";
      track.appendChild(fill);
      body.appendChild(track);
    } else {
      titleEl.textContent = "On-Device Timer";
      body.append(
        el("strong", "", media.timerLeft),
        el("div", "sub", "Running locally with zero wake-lock telemetry")
      );
      const track = el("div", "nowbar-progress-track");
      const fill = el("div", "nowbar-progress-fill");
      fill.style.width = "64%";
      track.appendChild(fill);
      body.appendChild(track);
    }
    const modeRow = el("div", "btn-row");
    const cycleBtn = el("button", "btn btn-secondary btn-compact", "Cycle Activity");
    cycleBtn.type = "button";
    cycleBtn.onclick = () => {
      nowBarMode = (nowBarMode + 1) % 3;
      updateNowBar();
    };
    modeRow.appendChild(cycleBtn);
    body.appendChild(modeRow);
    return;
  }

  const browserPolicy = osState?.policies?.find((p) => p.appId === "anon-browser");
  const hopLabel = browserPolicy?.mode === "offline" ? "Offline" : `${browserPolicy?.hops?.length || 3}-Hop Mixnet`;
  const chaffOn = Boolean(osState?.chaffActive);
  titleEl.textContent = osState?.persona === "decoy" ? "Decoy Session" : "Shield Live Activity";
  body.append(
    el("strong", "", `${hopLabel} · Epoch #${osState?.epoch ?? 0}`),
    el("div", "sub", `${chaffOn ? "Cover chaffing active" : "Cover chaffing paused"} · ${osState?.amnesicMode ? "Amnesic RAM" : "Standard"}`)
  );
  const track = el("div", "nowbar-progress-track");
  const fill = el("div", "nowbar-progress-fill");
  fill.style.width = chaffOn ? "82%" : "36%";
  track.appendChild(fill);
  const actions = el("div", "btn-row");
  const shieldBtn = el("button", "btn btn-primary btn-compact", "Open Shield");
  shieldBtn.type = "button";
  shieldBtn.onclick = () => {
    sheet.classList.add("hidden");
    openApp("shield");
  };
  const cycleBtn = el("button", "btn btn-secondary btn-compact", "Next Card");
  cycleBtn.type = "button";
  cycleBtn.onclick = () => {
    nowBarMode = (nowBarMode + 1) % 3;
    updateNowBar();
  };
  actions.append(shieldBtn, cycleBtn);
  body.append(track, actions);
}

function renderNowBrief() {
  if (!osState) return;
  const anySensor = Object.values(osState.sensors).some(Boolean);
  const alerts = getPrivacyAlertItems();
  const titleEl = document.getElementById("homeWidgetTitle");
  const sumEl = document.getElementById("homeShieldSummary");
  const kickerEl = document.getElementById("briefKicker");
  const actionsWrap = document.getElementById("homeBriefActions");

  kickerEl.textContent = osState.persona === "decoy" ? "Local Session" : "On-Device Now Brief";
  titleEl.textContent =
    osState.persona === "decoy"
      ? "Decoy Session Active"
      : anySensor
      ? "Sensor Access Active"
      : "Shield Active";
  sumEl.textContent = `${osState.radios.basebandIsolated ? "Radio cut" : "Cell active"} · ${osState.amnesicMode ? "Amnesic" : "Standard"} · Epoch #${osState.epoch}`;

  clearNode(actionsWrap);
  const weather = osState.phone?.weather;
  const eventsCount = (osState.phone?.events || []).length;
  const tasksOpen = (osState.phone?.tasks || []).filter((t) => !t.done).length;
  const androidCount = getInstalledAndroidApps().length;
  const pendingPerms = (osState.phone?.permissionRequests || []).length;

  const chips = [
    [weather?.temp !== undefined ? `${weather.temp}° ${weather.city}` : "Weather", () => openApp("weather")],
    pendingPerms
      ? [`${pendingPerms} Perm Requests`, () => { permTab = "requests"; openApp("permissions"); }]
      : [`${eventsCount} Events · ${tasksOpen} Tasks`, () => openApp(tasksOpen ? "tasks" : "calendar")],
    [`Play Store (${androidCount})`, () => openApp("playstore")],
  ];
  if (alerts.length) {
    chips[2] = [`${alerts.length} Privacy Alert`, () => toggleShade(true, "notifs")];
  }

  chips.forEach(([label, handler]) => {
    const btn = el("button", "brief-chip-btn", label);
    btn.type = "button";
    btn.onclick = (ev) => {
      ev.stopPropagation();
      handler();
    };
    actionsWrap.appendChild(btn);
  });
}

function updateIndicators() {
  if (!osState) return;
  const anySensor = Object.values(osState.sensors).some(Boolean);
  const alerts = getPrivacyAlertItems();
  const browserPolicy = osState.policies.find((p) => p.appId === "anon-browser");
  const routeText =
    browserPolicy?.mode === "offline"
      ? "Offline"
      : `${browserPolicy?.hops.length || 3}-Hop${osState.coverChaffEnabled ? " · Chaff" : ""}`;

  document.getElementById("statusRouteText").textContent = routeText;
  document.getElementById("sensorStatusText").textContent = anySensor ? "Sensor On" : "Off";
  document.getElementById("statusAlertBadge").classList.toggle("hidden", alerts.length === 0);
  document.getElementById("lockMetaLine").textContent = `${osState.slot} · ${osState.amnesicMode ? "Amnesic RAM" : "Standard"} · Epoch #${osState.epoch}`;

  renderLockWidgets();
  renderNowBrief();
  renderGlassWidgetStack();
  updateNowBar();

  document.getElementById("lastActionCaption").textContent = `${osState.lastAction} · interactive architecture prototype (not a flashable ARM64 ROM)`;

  const qt = osState.phone?.quickToggles;
  if (qt) {
    document.getElementById("brightnessOverlay").style.opacity = String((100 - qt.brightness) * 0.0065);
    document.getElementById("torchGlow").classList.toggle("hidden", !qt.torch);
    document.getElementById("brightnessSlider").value = String(qt.brightness);
    document.getElementById("brightnessVal").textContent = `${qt.brightness}%`;
    document.getElementById("volumeSlider").value = String(qt.volume);
    document.getElementById("volumeVal").textContent = `${qt.volume}%`;
    const batLevel = document.getElementById("batteryLevel");
    if (batLevel) {
      if (prefs.batteryStyle === "icon") batLevel.textContent = "🔋";
      else if (prefs.batteryStyle === "both") batLevel.textContent = "🔋 98%";
      else batLevel.textContent = qt.batterySaver ? "98% · Saver" : "98%";
    }
    const batBtn = document.getElementById("shadeBatteryBtn");
    const batSub = document.getElementById("shadeBatterySub");
    if (batBtn) batBtn.classList.toggle("saver-on", Boolean(qt.batterySaver));
    if (batSub) batSub.textContent = qt.batterySaver ? "On" : "Off";
  }

  applyUiPrefs();

  if (!document.getElementById("shadeOverlay").classList.contains("hidden")) {
    renderShade();
  }
}

function renderHomePagerAndGrid() {
  const pages = getHomePages();
  if (homePage >= pages.length) homePage = 0;

  const pager = document.getElementById("homePager");
  clearNode(pager);
  pages.forEach((p, idx) => {
    const btn = el("button", `pager-btn${idx === homePage ? " active" : ""}`, p.name);
    btn.type = "button";
    btn.dataset.page = String(idx);
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(idx === homePage));
    btn.onclick = () => {
      homePage = idx;
      renderHomePagerAndGrid();
    };
    pager.appendChild(btn);
  });

  const grid = document.getElementById("appGrid");
  clearNode(grid);
  const current = pages[homePage] || pages[0];
  const visibleApps = current.apps.filter((app) => !prefs.hiddenApps.includes(app.id));

  for (const app of visibleApps) {
    const btn = el("button", "app-icon");
    btn.type = "button";
    btn.dataset.app = app.id;
    btn.append(buildAppIconBox(app), el("span", "", app.label));
    btn.onclick = () => openApp(app.id);
    grid.appendChild(btn);
  }

  if (homePage === 2 && !getInstalledAndroidApps().length) {
    const hint = el("div", "muted-note", "Open Play Store to install sandboxed Android apps or sideload APKs.");
    hint.style.gridColumn = "1 / -1";
    hint.style.textAlign = "center";
    hint.style.padding = "14px 8px";
    grid.appendChild(hint);
  }

  document.querySelectorAll(".dock-btn").forEach((btn) => {
    const id = btn.dataset.app;
    clearNode(btn);
    const inner = el("span", "dock-icon-inner");
    inner.innerHTML = ICONS[id] || "";
    btn.appendChild(inner);
    btn.onclick = () => openApp(id);
  });
}

function renderEdgePanel() {
  const appsList = document.getElementById("edgeAppsList");
  const toolsList = document.getElementById("edgeToolsList");
  clearNode(appsList);
  clearNode(toolsList);

  const pinnedIds = ["shield", "permissions", "playstore", "browser", "vault", "sanitizer"];
  pinnedIds.forEach((id) => {
    const meta = BUILTIN_APPS.find((a) => a.id === id);
    if (!meta) return;
    const tile = el("button", "edge-app-tile");
    tile.type = "button";
    tile.dataset.app = id;
    tile.append(buildAppIconBox(meta), el("span", "", meta.label));
    tile.onclick = () => {
      openApp(id);
    };
    appsList.appendChild(tile);
  });

  const qt = osState?.phone?.quickToggles || { torch: false };
  const tools = [
    ["Rotate ID & Circuits", "", async () => {
      applyState(await apiRequest("/api/identity/rotate", { method: "POST" }));
      closeEdgePanel();
    }],
    [qt.torch ? "Turn Off Torch" : "Flashlight On", "", async () => {
      applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ torch: !qt.torch }) }));
    }],
    [qt.batterySaver ? "Battery Saver: On" : "Battery Saver: Off", "", async () => {
      applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ batterySaver: !qt.batterySaver }) }));
    }],
    ["Scrub RAM Now", "", async () => {
      applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
      closeEdgePanel();
    }],
    ["Replay 3D Boot", "", () => {
      closeEdgePanel();
      triggerBoot3D();
    }],
    ["Lock & Wipe Session", "danger", async () => {
      closeEdgePanel();
      applyState(await apiRequest("/api/lock", { method: "POST" }));
      showScreen("lockScreen");
    }],
  ];

  tools.forEach(([label, cls, handler]) => {
    const btn = el("button", `edge-tool-btn${cls ? ` ${cls}` : ""}`, label);
    btn.type = "button";
    btn.onclick = handler;
    toolsList.appendChild(btn);
  });
}

function renderShadeMediaCard() {
  const card = document.getElementById("shadeMediaCard");
  if (!card) return;
  clearNode(card);
  const media = typeof window.getCallidusMediaMeta === "function" ? window.getCallidusMediaMeta() : null;
  const head = el("div", "shade-media-head");
  head.append(
    el("strong", "", media ? media.title : "Local Audio"),
    el("small", "", media ? `${media.artist} · ${media.progress} / ${media.duration}` : "Offline playback")
  );
  const btns = el("div", "shade-media-btns");
  [
    ["Prev", "prev"],
    [media?.playing ? "Pause" : "Play", "toggle"],
    ["Next", "next"],
  ].forEach(([lbl, act]) => {
    const b = el("button", "btn btn-secondary btn-compact", lbl);
    b.type = "button";
    b.onclick = () => {
      if (typeof window.controlCallidusMedia === "function") {
        window.controlCallidusMedia(act);
      }
      renderShadeMediaCard();
      updateNowBar();
    };
    btns.appendChild(b);
  });
  card.append(head, btns);
}

function renderShadeCustomizeBar() {
  const bar = document.getElementById("shadeCustomizeBar");
  if (!bar) return;
  bar.classList.toggle("hidden", !shadeCustomOpen);
  if (!shadeCustomOpen) return;
  clearNode(bar);

  const items = [
    ["Expanded Sliders", "quickExpandedSliders"],
    ["Compact Media", "quickCompactMedia"],
    ["Dark Mode Tile", "quickShowDarkStandalone"],
    ["Net Speed", "showNetSpeed"],
    ["Edge Panel", "edgeEnabled"],
    ["3-Btn Nav", "navMode", "3btn", "gesture"],
  ];

  items.forEach(([label, key, onVal, offVal]) => {
    const isOn = onVal !== undefined ? prefs[key] === onVal : Boolean(prefs[key]);
    const chip = el("button", `shade-custom-chip${isOn ? " on" : ""}`, label);
    chip.type = "button";
    chip.onclick = () => {
      prefs[key] = onVal !== undefined ? (isOn ? offVal : onVal) : !isOn;
      savePrefs();
      applyUiPrefs();
      renderShadeCustomizeBar();
    };
    bar.appendChild(chip);
  });
}

function renderShade() {
  if (!osState) return;
  const quickPane = document.getElementById("shadeQuickPane");
  const notifsPane = document.getElementById("shadeNotifsPane");
  const tabQuick = document.getElementById("shadeTabQuick");
  const tabNotifs = document.getElementById("shadeTabNotifs");

  const isQuick = shadeTab === "quick";
  quickPane.classList.toggle("hidden", !isQuick);
  notifsPane.classList.toggle("hidden", isQuick);
  tabQuick.classList.toggle("active", isQuick);
  tabQuick.setAttribute("aria-selected", String(isQuick));
  tabNotifs.classList.toggle("active", !isQuick);
  tabNotifs.setAttribute("aria-selected", String(!isQuick));

  renderShadeCustomizeBar();

  const thermalBanner = document.getElementById("quickThermalBanner");
  if (thermalBanner) {
    const policy = osState.kernelConfig?.thermalPolicy || "dynamic";
    const threshold = policy === "aggressive" ? 70 : 75;
    const estTemp = Math.round(cpuAmbientC + (cpuWorkloadPct / 100) * 36 + 18);
    const isThrottling = policy !== "disabled" && estTemp >= threshold;
    thermalBanner.classList.toggle("hidden", !isThrottling);
    const sub = document.getElementById("quickThermalSub");
    if (sub) {
      sub.textContent = isThrottling
        ? `SoC core temp ${estTemp}°C exceeds threshold (${threshold}°C) · Dynamic throttling engaged`
        : "Thermal parameters nominal";
    }
  }

  // Hero 2-column pills (RF Cut + Mixnet Chaff)
  const hero = document.getElementById("shadeHeroTiles");
  clearNode(hero);
  const heroItems = [
    [
      "RF / Airplane",
      osState.radios.basebandIsolated ? "Isolated" : "Cell Active",
      osState.radios.basebandIsolated,
      async () => applyState(await apiRequest("/api/radios/basebandIsolated/toggle", { method: "POST" })),
    ],
    [
      "Mixnet Chaff",
      osState.coverChaffEnabled ? "Active" : "Paused",
      osState.coverChaffEnabled,
      async () => applyState(await apiRequest("/api/net/options", { method: "POST", body: JSON.stringify({ coverChaffEnabled: !osState.coverChaffEnabled }) })),
    ],
  ];
  heroItems.forEach(([title, sub, active, handler]) => {
    const tile = el("button", `shade-hero-tile${active ? " active" : ""}`);
    tile.type = "button";
    tile.append(el("strong", "", title), el("small", "", sub));
    tile.onclick = handler;
    hero.appendChild(tile);
  });

  // 8 Round Flagship Tiles
  const grid = document.getElementById("shadeToggles");
  clearNode(grid);
  const qt = osState.phone?.quickToggles || { dnd: false, torch: false };
  const roundTiles = [
    ["Camera", "camera", !osState.sensors.camera, "shield-on", async () => applyState(await apiRequest("/api/sensors/camera/toggle", { method: "POST" }))],
    ["Mic", "voice", !osState.sensors.mic, "shield-on", async () => applyState(await apiRequest("/api/sensors/mic/toggle", { method: "POST" }))],
    ["Location", "maps", !osState.sensors.location, "shield-on", async () => applyState(await apiRequest("/api/sensors/location/toggle", { method: "POST" }))],
    ["DND", "clock", qt.dnd, "active", async () => applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ dnd: !qt.dnd }) }))],
    ["Torch", "weather", qt.torch, "active", async () => applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ torch: !qt.torch }) }))],
    ["Rotate ID", "mixnet", false, "", async () => applyState(await apiRequest("/api/identity/rotate", { method: "POST" }))],
    ["Play GMS", "playstore", Boolean(osState.phone?.sandboxedPlayEnabled), "active", async () => applyState(await apiRequest("/api/phone/playstore/toggle-gms", { method: "POST" }))],
    ["Lock", "vault", false, "", async () => {
      toggleShade(false);
      applyState(await apiRequest("/api/lock", { method: "POST" }));
      showScreen("lockScreen");
    }],
  ];

  roundTiles.forEach(([label, iconKey, isActive, cls, handler]) => {
    const btn = el("button", `shade-round-tile${isActive && cls ? ` ${cls}` : ""}`);
    btn.type = "button";
    const dot = el("span", "shade-round-dot");
    dot.innerHTML = ICONS[iconKey] || "";
    btn.append(dot, el("span", "", label));
    btn.onclick = handler;
    grid.appendChild(btn);
  });

  renderShadeMediaCard();

  // Privacy Alerts Banner
  const alertBanner = document.getElementById("privacyAlertsBanner");
  const alerts = getPrivacyAlertItems();
  clearNode(alertBanner);
  alertBanner.classList.toggle("hidden", alerts.length === 0);
  if (alerts.length) {
    alertBanner.appendChild(el("span", "", alerts.join(" · ")));
    const fixBtn = el("button", "deny-link", "Shield");
    fixBtn.type = "button";
    fixBtn.onclick = () => {
      toggleShade(false);
      openApp("shield");
    };
    alertBanner.appendChild(fixBtn);
  }

  // Grouped Notifications List (expandable threads + quick reply)
  const notifs = document.getElementById("shadeNotifs");
  clearNode(notifs);
  const items = osState.phone?.notifications || [];
  if (!items.length) {
    notifs.appendChild(el("p", "muted-note", "All caught up."));
    return;
  }
  const groups = new Map();
  items.forEach((n) => {
    const key = n.app || "System";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  });

  groups.forEach((groupItems, appName) => {
    const card = el("div", `notif-group-card${appName === "Hardware Sensors" ? " sensor-alert-notif-card" : ""}`);
    const isExpanded = expandedNotifGroups.has(appName) || groupItems.length === 1;
    const head = el("button", "notif-group-head");
    head.type = "button";
    head.append(
      el("strong", "", `${appName} (${groupItems.length})`),
      el("small", "", isExpanded ? "Hide" : "Expand")
    );
    head.onclick = () => {
      if (expandedNotifGroups.has(appName)) expandedNotifGroups.delete(appName);
      else expandedNotifGroups.add(appName);
      renderShade();
    };
    card.appendChild(head);

    if (isExpanded) {
      const bodyWrap = el("div", "notif-group-body");
      groupItems.forEach((n) => {
        const row = el("div", "notif-item-row");
        const top = el("div", "notif-item-top");
        const copy = el("span", "", `${n.title} · ${n.time}`);
        const dis = el("button", "deny-link", "Dismiss");
        dis.type = "button";
        dis.style.color = "var(--muted)";
        dis.onclick = async () => {
          card.classList.add("sweeping");
          setTimeout(async () => {
            applyState(await apiRequest(`/api/phone/notifications/${encodeURIComponent(n.id)}/dismiss`, { method: "POST" }));
          }, 150);
        };
        top.append(copy, dis);
        row.appendChild(top);

        if (appName === "Messages" || appName === "Mail") {
          const replyRow = el("div", "notif-reply-row");
          const inp = el("input", "");
          inp.type = "text";
          inp.placeholder = "Quick encrypted reply...";
          const sendBtn = el("button", "btn btn-primary btn-compact", "Reply");
          sendBtn.type = "button";
          sendBtn.onclick = async () => {
            const text = inp.value.trim();
            if (!text) return;
            triggerHaptic(8);
            applyState(
              await apiRequest(`/api/phone/notifications/${encodeURIComponent(n.id)}/reply`, {
                method: "POST",
                body: JSON.stringify({ text }),
              })
            );
          };
          replyRow.append(inp, sendBtn);
          row.appendChild(replyRow);
        }
        bodyWrap.appendChild(row);
      });
      card.appendChild(bodyWrap);
    }
    notifs.appendChild(card);
  });
}

function renderDrawerGrid() {
  const grid = document.getElementById("drawerGrid");
  if (!grid) return;
  clearNode(grid);
  const q = drawerQuery.trim().toLowerCase();
  const apps = getAllSearchableApps().filter((app) => {
    if (prefs.hiddenApps.includes(app.id)) return false;
    if (drawerCat === "everyday" && app.cat !== "everyday") return false;
    if (drawerCat === "privacy" && app.cat !== "privacy") return false;
    if (drawerCat === "android" && app.cat !== "android") return false;
    if (q && !app.label.toLowerCase().includes(q) && !(app.subtitle || "").toLowerCase().includes(q)) return false;
    return true;
  });

  if (!apps.length) {
    const empty = el("p", "muted-note", "No matching apps.");
    empty.style.gridColumn = "1 / -1";
    grid.appendChild(empty);
    return;
  }

  apps.forEach((app) => {
    const btn = el("button", "app-icon");
    btn.type = "button";
    btn.append(buildAppIconBox(app), el("span", "", app.label));
    btn.onclick = () => {
      document.getElementById("drawerOverlay").classList.add("hidden");
      openApp(app.id);
    };
    grid.appendChild(btn);
  });
}

function renderFinderResults() {
  const out = document.getElementById("finderResults");
  if (!out) return;
  clearNode(out);
  const q = finderQuery.trim().toLowerCase();

  const matches = [];
  getAllSearchableApps().forEach((a) => {
    if (!q || a.label.toLowerCase().includes(q) || (a.subtitle || "").toLowerCase().includes(q)) {
      matches.push({ title: a.label, sub: a.isAndroid ? "Sandboxed Android App" : "System App", action: () => openApp(a.id) });
    }
  });

  if (osState?.phone) {
    (osState.phone.contacts || []).forEach((c) => {
      if (q && (c.name.toLowerCase().includes(q) || (c.phone || "").toLowerCase().includes(q))) {
        matches.push({ title: c.name, sub: `Contact · ${c.phone || "Encrypted"}`, action: () => openApp("contacts") });
      }
    });
    (osState.phone.files || []).forEach((f) => {
      if (q && (f.name.toLowerCase().includes(q) || (f.content || "").toLowerCase().includes(q))) {
        matches.push({ title: f.name, sub: `File · ${f.folder}`, action: () => openApp("files") });
      }
    });
    (osState.phone.mail || []).forEach((m) => {
      if (q && (m.subject.toLowerCase().includes(q) || m.from.toLowerCase().includes(q))) {
        matches.push({ title: m.subject, sub: `Mail · ${m.from}`, action: () => openApp("mail") });
      }
    });
    (osState.phone.tasks || []).forEach((t) => {
      if (q && t.title.toLowerCase().includes(q)) {
        matches.push({ title: t.title, sub: t.done ? "Task · Completed" : "Task · Open", action: () => openApp("tasks") });
      }
    });
  }

  const settingsKeywords = [
    ["Display & Wallpaper", "display"],
    ["Lock Screen & Security", "security"],
    ["Privacy & App Lock", "applock"],
    ["Play Store & APK", "play"],
    ["Device Care", "care"],
    ["Linux Kernel Config", "kernel"],
    ["About Callidus OS", "about"],
  ];
  settingsKeywords.forEach(([label, view]) => {
    if (q && label.toLowerCase().includes(q)) {
      matches.push({
        title: label,
        sub: "Settings",
        action: () => {
          settingsView = view;
          openApp("settings");
        },
      });
    }
  });

  const shown = matches.slice(0, 18);
  if (!shown.length) {
    out.appendChild(el("p", "muted-note", "No local matches found."));
    return;
  }
  shown.forEach((m) => {
    const row = el("button", "finder-row");
    row.type = "button";
    row.append(el("strong", "", m.title), el("small", "", m.sub));
    row.onclick = () => {
      document.getElementById("finderOverlay").classList.add("hidden");
      m.action();
    };
    out.appendChild(row);
  });
}

function renderRecents() {
  const list = document.getElementById("recentsList");
  const ramEl = document.getElementById("recentsRamReadout");
  if (ramEl && osState) {
    ramEl.textContent = `${recentApps.length} active · ${osState.memQuarantine} quarantined slots`;
  }
  clearNode(list);
  if (!recentApps.length) {
    const empty = el("p", "muted-note", "No apps running in memory.");
    empty.style.margin = "auto";
    list.appendChild(empty);
    return;
  }
  recentApps.forEach((id) => {
    const card = el("div", "recent-deck-card");
    const head = el("div", "recent-card-head");
    const meta = getAllSearchableApps().find((a) => a.id === id) || { id, label: getAppDisplayLabel(id) };
    const titleWrap = el("div", "recent-open");
    titleWrap.append(buildAppIconBox(meta), el("span", "", getAppDisplayLabel(id)));
    const lockBtn = el("button", "deny-link", prefs.lockedApps.includes(id) ? "Locked" : "Lock");
    lockBtn.type = "button";
    lockBtn.onclick = () => {
      const exists = prefs.lockedApps.includes(id);
      prefs.lockedApps = exists ? prefs.lockedApps.filter((x) => x !== id) : [...prefs.lockedApps, id];
      savePrefs();
      renderRecents();
    };
    head.append(titleWrap, lockBtn);

    const preview = el("div", "recent-card-preview");
    preview.append(
      el("strong", "", getAppDisplayLabel(id)),
      el("small", "muted-note", id.startsWith("android:") ? "Sandboxed Android Runtime" : "Isolated Callidus Process")
    );
    preview.onclick = () => {
      document.getElementById("recentsOverlay").classList.add("hidden");
      openApp(id);
    };

    const actions = el("div", "recent-card-actions");
    const openBtn = el("button", "btn btn-primary btn-compact", "Resume");
    openBtn.type = "button";
    openBtn.onclick = () => {
      document.getElementById("recentsOverlay").classList.add("hidden");
      openApp(id);
    };
    const closeBtn = el("button", "btn btn-secondary btn-compact", "Close");
    closeBtn.type = "button";
    closeBtn.onclick = () => {
      card.classList.add("scrubbing");
      setTimeout(() => {
        recentApps = recentApps.filter((x) => x !== id);
        renderRecents();
      }, 200);
    };
    actions.append(openBtn, closeBtn);
    card.append(head, preview, actions);
    list.appendChild(card);
  });
}

function renderWorkbench() {
  const panel = document.getElementById("workbenchPanel");
  clearNode(panel);
  if (!osState) return;

  if (currentTab === "compare") {
    const table = el("table", "compare-table");
    const thead = el("thead");
    const hrow = el("tr");
    ["Layer", "Callidus OS (Live)", "GrapheneOS", "Tails OS"].forEach((h) => {
      hrow.appendChild(el("th", "", h));
    });
    thead.appendChild(hrow);
    table.appendChild(thead);

    const tbody = el("tbody");
    for (const row of osState.comparison) {
      const tr = el("tr");
      tr.appendChild(el("td", "", row.capability));
      tr.appendChild(el("td", "col-callidus", row.callidus));
      tr.appendChild(el("td", "", row.graphene));
      tr.appendChild(el("td", "", row.tails));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    panel.appendChild(table);
    return;
  }

  if (currentTab === "pillars") {
    const grid = el("div", "pillar-grid");

    const maintained = el("div", "pillar-col");
    maintained.appendChild(el("h3", "", "Maintained Where Both Prevail"));
    const mList = el("div", "pillar-list");
    [
      ["Verified A/B Boot & Anti-Rollback", "From GrapheneOS: 4-stage SHA-256 boot attestation and monotonic slot rollback blocking."],
      ["Canaries, MTE Tags & Quarantine", "From GrapheneOS: Hardened memory allocation with tag mismatch detection and delayed reuse."],
      ["Amnesic RAM-Only Runtime", "From Tails OS: Volatile sessions that erase keys, sensors, and traces on lock or wipe."],
      ["Mandatory Multi-Hop Routing", "From Tails OS: Zero clearnet fallback; every app routes through isolated multi-hop paths."],
      ["AES-256-GCM Crypto-Shredding", "Opt-in encrypted Vault persistence only; ephemeral keys are zero-filled on panic or duress."],
    ].forEach(([t, d]) => {
      const item = el("div", "pillar-entry");
      item.append(el("strong", "", t), el("span", "", d));
      mList.appendChild(item);
    });
    maintained.appendChild(mList);

    const improved = el("div", "pillar-col");
    improved.appendChild(el("h3", "", "Improved Where Both Fall Short"));
    const iList = el("div", "pillar-list");
    [
      ["Per-App Isolated Mixnet + Chaff", "Fixes single-exit Tor correlation and manual VPN setup with isolated circuits and dummy cover traffic."],
      ["RF & Baseband Firewall", "Fixes cell-tower & Wi-Fi probe tracking with modem cut simulation and per-AP MAC rotation."],
      ["Auto Metadata & URL Sanitizer", "Fixes manual MAT2 hygiene by stripping UTM/tracking params and EXIF/header leaks inline."],
      ["Sandboxed Play Store & APK Audit", "Opt-in Android apps & APK sideloading with SHA-256 hashing and forced tracker stripping."],
      ["Duress PIN & Dead-Man Switch", "Adds decoy persona unlock (9110) with silent key shredding and configurable inactivity wipes."],
    ].forEach(([t, d]) => {
      const item = el("div", "pillar-entry");
      item.append(el("strong", "", t), el("span", "", d));
      iList.appendChild(item);
    });
    improved.appendChild(iList);

    grid.append(maintained, improved);
    panel.appendChild(grid);
    return;
  }

  if (currentTab === "audit") {
    if (!currentAudit.length) {
      panel.appendChild(el("p", "muted-note", "Select Run Leak Audit to test live IP, DNS, timing, RF, and sensor exposure."));
      return;
    }
    for (const check of currentAudit) {
      const row = el("div", "audit-row");
      const copy = el("div");
      copy.append(el("strong", "", check.name), el("p", "", check.detail));
      row.append(copy, el("span", `audit-state ${check.status}`, check.status));
      panel.appendChild(row);
    }
  }
}

function showScreen(id) {
  const frame = document.getElementById("phoneFrame");
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  frame.classList.toggle("home-active", id === "homeScreen");
  frame.classList.toggle("in-app", id === "appScreen");
  if (id !== "appScreen") activeAppId = null;
  if (id === "lockScreen") renderLockWidgets();
  if (id === "homeScreen") renderNowBrief();
}

function renderPinDots() {
  const dots = document.querySelectorAll("#pinDots span");
  dots.forEach((dot, idx) => {
    dot.classList.toggle("filled", idx < currentPin.length);
  });
}

async function submitPin(pinValue) {
  const prompt = document.getElementById("pinPrompt");
  try {
    const res = await apiRequest("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ pin: pinValue }),
    });
    currentPin = "";
    renderPinDots();
    prompt.classList.remove("error");
    prompt.textContent = "Enter PIN · 2468 Unlock · 9110 Duress Decoy";
    applyState(res.status);
    showScreen("homeScreen");
  } catch {
    currentPin = "";
    renderPinDots();
    prompt.classList.add("error");
    prompt.textContent = "Invalid PIN · Try 2468 (Unlock) or 9110 (Duress)";
  }
}

function makeToggleRow(label, sub, isOn, onText, offText, safeWhenOn, onClick) {
  const row = el("div", "row");
  const info = el("div", "row-label");
  info.appendChild(el("span", "", label));
  if (sub) info.appendChild(el("small", "", sub));
  const btn = el("button", `toggle-btn ${isOn === safeWhenOn ? "safe" : "warn"}`, isOn ? onText : offText);
  btn.type = "button";
  btn.onclick = onClick;
  row.append(info, btn);
  return row;
}

function renderRouteDiagram(hops) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 340 72");
  svg.setAttribute("class", "route-svg");

  const nodes = hops.length ? ["Device", ...hops] : ["Device", "Blocked"];
  const step = 300 / Math.max(1, nodes.length - 1);

  for (let i = 0; i < nodes.length - 1; i++) {
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", String(20 + i * step));
    line.setAttribute("y1", "30");
    line.setAttribute("x2", String(20 + (i + 1) * step));
    line.setAttribute("y2", "30");
    line.setAttribute("stroke", hops.length ? "var(--accent)" : "var(--danger)");
    line.setAttribute("stroke-width", "1.5");
    if (!hops.length) line.setAttribute("stroke-dasharray", "4 4");
    svg.appendChild(line);
  }

  nodes.forEach((name, idx) => {
    const cx = 20 + idx * step;
    const circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", String(cx));
    circle.setAttribute("cy", "30");
    circle.setAttribute("r", idx === 0 ? "5" : "4");
    circle.setAttribute("fill", hops.length ? "var(--accent)" : "var(--danger)");
    svg.appendChild(circle);

    const text = document.createElementNS(ns, "text");
    text.setAttribute("x", String(cx));
    text.setAttribute("y", "52");
    text.setAttribute("text-anchor", idx === 0 ? "start" : idx === nodes.length - 1 ? "end" : "middle");
    text.setAttribute("fill", "var(--muted)");
    text.setAttribute("font-size", "9");
    text.setAttribute("font-family", "var(--font-mono)");
    text.textContent = name.replace("guard-", "g-").replace("exit-", "e-");
    svg.appendChild(text);
  });

  return svg;
}

function promptAppLock(appId) {
  pendingUnlockAppId = appId;
  document.getElementById("appLockTitle").textContent = `${getAppDisplayLabel(appId)} Locked`;
  document.getElementById("appLockSub").textContent = "Authenticate locally to open this protected app.";
  document.getElementById("appLockPinInput").value = "";
  document.getElementById("appLockError").classList.add("hidden");
  document.getElementById("appLockOverlay").classList.remove("hidden");
}

function renderSettingsApp(body, titleEl, metaEl) {
  metaEl.textContent = `v${osState.version}`;
  if (settingsView !== "main") {
    const backRow = el("button", "btn btn-secondary btn-compact", "← All Settings");
    backRow.type = "button";
    backRow.onclick = () => {
      settingsView = "main";
      openApp("settings", true);
    };
    body.appendChild(backRow);
  }

  if (settingsView === "main") {
    titleEl.textContent = "Settings";
    const search = el("input", "text-input");
    search.type = "search";
    search.placeholder = "Search settings (kernel, permissions, wallpaper...)";
    search.value = settingsQuery;
    const menuBlock = el("div", "section-block");

    const items = [
      ["Display & Wallpaper", "Theme, dark dim, icon scale, clock, nav", "display", "weather"],
      ["Sound & Vibration", "Media, ring, haptic feedback, DND", "sound", "music"],
      ["Battery & Saver", "Battery Saver, background rest, usage", "battery", "memory"],
      ["Storage & Memory", "Internal storage, RAM scrubbing, cache", "storage", "vault"],
      ["Network & Internet", "Wi-Fi, mobile data, OHTTP DNS, hotspot", "connections", "radios"],
      ["Connected Devices", "Bluetooth, USB accessory pairing", "connections", "settings"],
      ["Apps & Notifications", "Installed apps, permission audit, quick reply", "applock", "permissions"],
      ["Lock Screen & Security", "Amnesic RAM, PIN, metadata strip, dead-man", "security", "vault"],
      ["User Profiles", "Isolated Personal, Work & Burner spaces", "profiles", "shield"],
      ["Privacy & Permissions", "Camera, mic, location permission manager", "applock", "shield"],
      ["Play Store & APK", "Sandboxed GMS & APK sideloading audit", "play", "playstore"],
      ["Accessibility", "Text scaling, high contrast, haptic touch", "accessibility", "settings"],
      ["Linux Kernel Config", "CPU freq graph, governor, LSM & sysctl", "kernel", "terminal"],
      ["Updates & Fastboot", "A/B partition slots & verified boot flasher", "updates", "memory"],
      ["System, Backup & Install", "Theme, encrypted backup, PWA & offline", "system", "settings"],
      ["About Callidus OS", "Attestation digest & 3D boot reveal", "about", "settings"],
    ];

    const renderMenuItems = () => {
      clearNode(menuBlock);
      const q = settingsQuery.trim().toLowerCase();
      const filtered = items.filter(([l, s]) => !q || l.toLowerCase().includes(q) || s.toLowerCase().includes(q));
      if (!filtered.length) {
        menuBlock.appendChild(el("p", "muted-note", "No matching settings."));
        return;
      }
      filtered.forEach(([label, sub, view, iconKey]) => {
        const row = el("button", "row");
        row.type = "button";
        row.style.width = "100%";
        row.style.textAlign = "left";
        const left = el("div", "row-label");
        left.style.flexDirection = "row";
        left.style.alignItems = "center";
        left.style.gap = "10px";
        const mini = el("span", "icon-box");
        mini.dataset.app = iconKey;
        mini.style.width = "32px";
        mini.style.height = "32px";
        mini.style.borderRadius = "11px";
        mini.style.flexShrink = "0";
        mini.innerHTML = ICONS[iconKey] || "";
        const txt = el("div", "row-label");
        txt.append(el("span", "", label), el("small", "", sub));
        left.append(mini, txt);
        const chev = el("span", "muted-note", "›");
        chev.style.fontSize = "16px";
        row.append(left, chev);
        row.onclick = () => {
          settingsView = view;
          openApp("settings", true);
        };
        menuBlock.appendChild(row);
      });
    };

    search.oninput = (e) => {
      settingsQuery = e.target.value;
      renderMenuItems();
    };
    renderMenuItems();
    body.append(search, menuBlock);
    return;
  }

  if (settingsView === "display") {
    titleEl.textContent = "Display";
    const block = el("div", "section-block");
    block.appendChild(
      makeToggleRow("Theme Appearance", "Flagship silk-glass light / dark", !prefs.themeLight, "Dark", "Light", true, () => {
        prefs.themeLight = !prefs.themeLight;
        savePrefs();
        applyUiPrefs();
        openApp("settings", true);
      })
    );
    block.appendChild(
      makeToggleRow("Edge Panel Handle", "Frosted quick apps & privacy drawer", prefs.edgeEnabled, "On", "Off", true, () => {
        prefs.edgeEnabled = !prefs.edgeEnabled;
        savePrefs();
        applyUiPrefs();
        openApp("settings", true);
      })
    );
    block.appendChild(
      makeToggleRow("Status Bar Net Speed", "Display live mixnet / chaff rate", prefs.showNetSpeed, "Shown", "Hidden", true, () => {
        prefs.showNetSpeed = !prefs.showNetSpeed;
        savePrefs();
        applyUiPrefs();
        openApp("settings", true);
      })
    );

    const batRow = el("div", "row");
    const bLabel = el("div", "row-label");
    bLabel.append(el("span", "", "Battery Indicator Style"), el("small", "", "Percentage, icon, or both"));
    const bSel = el("select");
    bSel.style.width = "120px";
    [
      ["percentage", "Percentage"],
      ["icon", "Icon Only"],
      ["both", "Icon & %"],
    ].forEach(([v, t]) => {
      const o = el("option", "", t);
      o.value = v;
      if (prefs.batteryStyle === v) o.selected = true;
      bSel.appendChild(o);
    });
    bSel.onchange = () => {
      prefs.batteryStyle = bSel.value;
      savePrefs();
      applyUiPrefs();
    };
    batRow.append(bLabel, bSel);
    block.appendChild(batRow);

    const clockRow = el("div", "row");
    const cLabel = el("div", "row-label");
    cLabel.append(el("span", "", "Lock Clock Style"), el("small", "", "Adaptive flagship typography"));
    const cSel = el("select");
    cSel.style.width = "120px";
    [["default", "Classic"], ["stacked", "Stacked"], ["minimal", "Minimal"], ["mono", "Mono"]].forEach(([v, t]) => {
      const o = el("option", "", t);
      o.value = v;
      if (prefs.clockStyle === v) o.selected = true;
      cSel.appendChild(o);
    });
    cSel.onchange = () => {
      prefs.clockStyle = cSel.value;
      savePrefs();
      applyUiPrefs();
    };
    clockRow.append(cLabel, cSel);
    block.appendChild(clockRow);

    const gridRow = el("div", "row");
    const gLabel = el("div", "row-label");
    gLabel.append(el("span", "", "Home Grid Density"), el("small", "", "App icon columns"));
    const gSel = el("select");
    gSel.style.width = "120px";
    [["4x3", "4 × 3"], ["3x4", "3 × 4"]].forEach(([v, t]) => {
      const o = el("option", "", t);
      o.value = v;
      if (prefs.gridMode === v) o.selected = true;
      gSel.appendChild(o);
    });
    gSel.onchange = () => {
      prefs.gridMode = gSel.value;
      savePrefs();
      applyUiPrefs();
    };
    gridRow.append(gLabel, gSel);
    block.appendChild(gridRow);

    const navRow = el("div", "row");
    const nLabel = el("div", "row-label");
    nLabel.append(el("span", "", "Navigation Bar"), el("small", "", "Gesture pill or 3-Button bar"));
    const nSel = el("select");
    nSel.style.width = "120px";
    [["gesture", "Gesture Pill"], ["3btn", "3 Buttons"]].forEach(([v, t]) => {
      const o = el("option", "", t);
      o.value = v;
      if (prefs.navMode === v) o.selected = true;
      nSel.appendChild(o);
    });
    nSel.onchange = () => {
      prefs.navMode = nSel.value;
      savePrefs();
      applyUiPrefs();
    };
    navRow.append(nLabel, nSel);
    block.appendChild(navRow);

    // Continuous Icon Scaling & Independent Dark Wallpaper Dim
    const scaleRow = el("div", "cpu-control-row");
    scaleRow.style.padding = "10px 0";
    const scaleLbl = el("div", "slider-label-row");
    const scaleVal = el("span", "mono tabular", `${Math.round((prefs.iconScale ?? 1) * 100)}%`);
    scaleLbl.append(el("small", "", "App Icon Scale"), scaleVal);
    const scaleInput = el("input", "");
    scaleInput.type = "range";
    scaleInput.min = "85";
    scaleInput.max = "112";
    scaleInput.value = String(Math.round((prefs.iconScale ?? 1) * 100));
    scaleInput.oninput = (e) => {
      prefs.iconScale = Number(e.target.value) / 100;
      scaleVal.textContent = `${e.target.value}%`;
      savePrefs();
      applyUiPrefs();
    };
    scaleRow.append(scaleLbl, scaleInput);
    block.appendChild(scaleRow);

    const dimRow = el("div", "cpu-control-row");
    dimRow.style.padding = "6px 0 4px";
    const dimLbl = el("div", "slider-label-row");
    const dimVal = el("span", "mono tabular", `${Math.round((prefs.wallpaperDim ?? 0.12) * 100)}%`);
    dimLbl.append(el("small", "", "Dark Mode Wallpaper Dim"), dimVal);
    const dimInput = el("input", "");
    dimInput.type = "range";
    dimInput.min = "0";
    dimInput.max = "55";
    dimInput.value = String(Math.round((prefs.wallpaperDim ?? 0.12) * 100));
    dimInput.oninput = (e) => {
      prefs.wallpaperDim = Number(e.target.value) / 100;
      dimVal.textContent = `${e.target.value}%`;
      savePrefs();
      applyUiPrefs();
    };
    dimRow.append(dimLbl, dimInput);
    block.appendChild(dimRow);

    // Dynamic Material Color Harmonies & Wallpaper Picker
    const harmCard = el("div", "harmony-picker-card");
    harmCard.appendChild(el("div", "section-title", "Dynamic Material Color Harmonies"));
    harmCard.appendChild(el("p", "muted-note", "Tonal palettes extracted from active wallpaper. Updates accents, silk blur glows, and control highlights in real-time."));

    const wpGrid = el("div", "wallpaper-preview-grid");
    [
      ["obsidian", "Deep Nebula", "radial-gradient(ellipse at 80% 20%, rgba(56, 189, 248, 0.4), transparent 70%), #070b14"],
      ["emerald-aurora", "Emerald Aurora", "radial-gradient(ellipse at 50% 20%, rgba(16, 185, 129, 0.45), transparent 70%), #03150d"],
      ["cyber-azure", "Cyber Azure", "radial-gradient(ellipse at 20% 20%, rgba(14, 165, 233, 0.45), transparent 70%), #040c1a"],
      ["solar-dusk", "Solar Dusk", "radial-gradient(ellipse at 70% 30%, rgba(245, 158, 11, 0.45), transparent 70%), #140807"],
    ].forEach(([wpKey, wpLabel, wpBg]) => {
      const tile = el("div", `wallpaper-tile${prefs.wallpaperPreset === wpKey ? " active" : ""}`);
      tile.style.background = wpBg;
      tile.appendChild(el("span", "wallpaper-tile-title", wpLabel));
      tile.onclick = () => {
        prefs.wallpaperPreset = wpKey;
        // Auto-recommend matching harmony
        if (wpKey === "obsidian" || wpKey === "cyber-azure") prefs.colorHarmony = "cyan";
        else if (wpKey === "emerald-aurora") prefs.colorHarmony = "emerald";
        else if (wpKey === "solar-dusk") prefs.colorHarmony = "amber";
        savePrefs();
        applyUiPrefs();
        openApp("settings", true);
      };
      wpGrid.appendChild(tile);
    });
    harmCard.appendChild(wpGrid);

    const harmRow = el("div", "harmony-palettes-row");
    [
      ["emerald", "Emerald Sovereign", ["#10b981", "#059669", "#34d399", "#064e3b"]],
      ["cyan", "Cyber Azure", ["#38bdf8", "#0284c7", "#7dd3fc", "#0c4a6e"]],
      ["violet", "Amethyst Stealth", ["#a855f7", "#7e22ce", "#c084fc", "#581c87"]],
      ["amber", "Solar Horizon", ["#f59e0b", "#d97706", "#fbbf24", "#78350f"]],
      ["rose", "Crimson Sentinel", ["#f43f5e", "#e11d48", "#fda4af", "#881337"]],
    ].forEach(([hKey, hLabel, dots]) => {
      const chip = el("div", `palette-chip${prefs.colorHarmony === hKey ? " active" : ""}`);
      const dotsWrap = el("div", "palette-dots");
      dots.forEach((d) => {
        const dot = el("div", "palette-dot");
        dot.style.background = d;
        dotsWrap.appendChild(dot);
      });
      chip.append(dotsWrap, el("span", "palette-chip-label", hLabel));
      chip.onclick = () => {
        prefs.colorHarmony = hKey;
        savePrefs();
        applyUiPrefs();
        openApp("settings", true);
      };
      harmRow.appendChild(chip);
    });
    harmCard.appendChild(harmRow);
    block.appendChild(harmCard);

    body.appendChild(block);
    return;
  }

  if (settingsView === "security") {
    titleEl.textContent = "Security";
    const block = el("div", "section-block");
    block.appendChild(
      makeToggleRow(
        "Amnesic RAM-Only Mode",
        "Wipes sensors, cache & keys automatically on lock",
        osState.amnesicMode,
        "Amnesic",
        "Standard",
        true,
        async () => {
          applyState(await apiRequest("/api/settings", { method: "POST", body: JSON.stringify({ amnesicMode: !osState.amnesicMode }) }));
          openApp("settings", true);
        }
      )
    );
    block.appendChild(
      makeToggleRow(
        "Auto Metadata Stripper",
        "Sanitizes shared links and headers inline",
        osState.scopes.autoStripMetadata,
        "On",
        "Manual",
        true,
        async () => {
          applyState(await apiRequest("/api/settings", { method: "POST", body: JSON.stringify({ autoStripMetadata: !osState.scopes.autoStripMetadata }) }));
          openApp("settings", true);
        }
      )
    );

    const dmRow = el("div", "row");
    const dmInfo = el("div", "row-label");
    dmInfo.append(el("span", "", "Dead-Man Inactivity Wipe"), el("small", "", "Auto-shreds keys if untouched"));
    const dmSelect = el("select");
    dmSelect.style.width = "108px";
    [[0, "Off"], [5, "5 min"], [15, "15 min"], [60, "60 min"]].forEach(([val, text]) => {
      const opt = el("option", "", text);
      opt.value = String(val);
      if (val === osState.deadManMinutes) opt.selected = true;
      dmSelect.appendChild(opt);
    });
    dmSelect.onchange = async () => {
      applyState(await apiRequest("/api/settings", { method: "POST", body: JSON.stringify({ deadManMinutes: Number(dmSelect.value) }) }));
    };
    dmRow.append(dmInfo, dmSelect);
    block.appendChild(dmRow);
    body.appendChild(block);

    const actions = el("div", "section-block");
    const lockBtn = el("button", "btn btn-secondary btn-block", "Lock & Scrub Session");
    lockBtn.type = "button";
    lockBtn.onclick = async () => {
      applyState(await apiRequest("/api/lock", { method: "POST" }));
      showScreen("lockScreen");
    };
    const dmBtn = el("button", "btn btn-danger btn-block", "Simulate Dead-Man Timeout");
    dmBtn.type = "button";
    dmBtn.style.marginTop = "8px";
    dmBtn.onclick = async () => {
      applyState(await apiRequest("/api/panic-wipe", { method: "POST", body: JSON.stringify({ reason: "deadman" }) }));
      showScreen("lockScreen");
    };
    actions.append(lockBtn, dmBtn);
    body.appendChild(actions);
    return;
  }

  if (settingsView === "applock") {
    titleEl.textContent = "App Lock";
    const info = el("div", "section-block");
    const alerts = getPrivacyAlertItems();
    info.appendChild(el("p", "muted-note", alerts.length ? `Active alerts: ${alerts.join(" · ")}` : "All sensors blocked and signed state verified."));
    const shieldBtn = el("button", "btn btn-primary btn-block", "Open Per-App Shield Sandboxes");
    shieldBtn.type = "button";
    shieldBtn.style.marginTop = "8px";
    shieldBtn.onclick = () => openApp("shield");
    const pendingCount = (osState.phone?.permissionRequests || []).length;
    const permBtn = el("button", "btn btn-secondary btn-block", pendingCount ? `Permissions Manager (${pendingCount} pending)` : "Open Permissions Manager");
    permBtn.type = "button";
    permBtn.style.marginTop = "8px";
    permBtn.onclick = () => {
      permTab = "requests";
      openApp("permissions");
    };
    info.append(shieldBtn, permBtn);
    body.appendChild(info);

    const lockBlock = el("div", "section-block");
    lockBlock.appendChild(el("div", "section-title", "Protect or Hide Apps"));
    const candidates = ["messages", "mail", "photos", "vault", "files", "playstore", ...getInstalledAndroidApps().map((a) => `android:${a.id}`)];
    candidates.forEach((id) => {
      const row = el("div", "row");
      const lbl = el("div", "row-label");
      lbl.append(el("span", "", getAppDisplayLabel(id)), el("small", "", id.startsWith("android:") ? "Android / APK" : "Built-in App"));
      const btns = el("div", "btn-row");
      const isLocked = prefs.lockedApps.includes(id);
      const isHidden = prefs.hiddenApps.includes(id);
      const lBtn = el("button", `toggle-btn ${isLocked ? "safe" : ""}`, isLocked ? "Locked" : "Lock");
      lBtn.type = "button";
      lBtn.onclick = () => {
        prefs.lockedApps = isLocked ? prefs.lockedApps.filter((x) => x !== id) : [...prefs.lockedApps, id];
        savePrefs();
        renderHomePagerAndGrid();
        openApp("settings", true);
      };
      const hBtn = el("button", `toggle-btn ${isHidden ? "warn" : ""}`, isHidden ? "Hidden" : "Hide");
      hBtn.type = "button";
      hBtn.onclick = () => {
        prefs.hiddenApps = isHidden ? prefs.hiddenApps.filter((x) => x !== id) : [...prefs.hiddenApps, id];
        savePrefs();
        renderHomePagerAndGrid();
        openApp("settings", true);
      };
      btns.append(lBtn, hBtn);
      row.append(lbl, btns);
      lockBlock.appendChild(row);
    });
    body.appendChild(lockBlock);
    return;
  }

  if (settingsView === "play") {
    titleEl.textContent = "Android & APK";
    const block = el("div", "section-block");
    block.appendChild(
      makeToggleRow(
        "Sandboxed Play Services",
        "Unprivileged compatibility layer with zero root",
        Boolean(osState.phone?.sandboxedPlayEnabled),
        "Enabled",
        "Disabled",
        true,
        async () => {
          applyState(await apiRequest("/api/phone/playstore/toggle-gms", { method: "POST" }));
          openApp("settings", true);
        }
      )
    );
    block.appendChild(
      makeToggleRow(
        "APK Sideloading",
        "Allows local .apk static audit & SHA-256 verification",
        Boolean(osState.phone?.apkSideloadEnabled),
        "Allowed",
        "Blocked",
        true,
        async () => {
          applyState(await apiRequest("/api/phone/playstore/toggle-sideload", { method: "POST" }));
          openApp("settings", true);
        }
      )
    );
    const goPlay = el("button", "btn btn-primary btn-block", "Open Play Store & APK Sideloader");
    goPlay.type = "button";
    goPlay.style.marginTop = "10px";
    goPlay.onclick = () => openApp("playstore");
    block.appendChild(goPlay);
    body.appendChild(block);
    return;
  }

  if (settingsView === "connections") {
    titleEl.textContent = "Connections";
    const block = el("div", "section-block");
    const rBtn = el("button", "btn btn-secondary btn-block", "Open Radio & Baseband Firewall");
    rBtn.type = "button";
    rBtn.onclick = () => openApp("radios");
    const mBtn = el("button", "btn btn-primary btn-block", "Open Mixnet Router");
    mBtn.type = "button";
    mBtn.style.marginTop = "8px";
    mBtn.onclick = () => openApp("mixnet");
    block.append(rBtn, mBtn);
    body.appendChild(block);
    return;
  }

  if (settingsView === "care") {
    titleEl.textContent = "Device Care";
    const block = el("div", "section-block");
    const qt = osState.phone?.quickToggles || {};
    block.appendChild(el("div", "kv-line", `Slot: ${osState.slot} (${osState.slotDigest})`));
    block.appendChild(el("div", "kv-line", `RAM Quarantine: ${osState.memQuarantine} zeroed slots`));
    block.appendChild(el("div", "kv-line", `Violations Stopped: ${osState.memBlockedViolations}`));
    block.appendChild(el("div", "kv-line", `Background Tasks: ${qt.backgroundRestricted ? "Restricted (Saver)" : "Active"}`));
    block.appendChild(el("div", "kv-line", `Session Wipes: ${osState.wipeEvents}`));
    block.appendChild(
      makeToggleRow(
        "Battery Saver Mode",
        "Restricts background processes & pauses mixnet chaff",
        Boolean(qt.batterySaver),
        "On",
        "Off",
        false,
        async () => {
          applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ batterySaver: !qt.batterySaver }) }));
          openApp("settings", true);
        }
      )
    );
    const scrub = el("button", "btn btn-primary btn-block", "Optimize & Scrub Volatile RAM");
    scrub.type = "button";
    scrub.style.marginTop = "10px";
    scrub.onclick = async () => {
      applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
      openApp("settings", true);
    };
    const audit = el("button", "btn btn-secondary btn-block", "Run Live Leak Audit");
    audit.type = "button";
    audit.style.marginTop = "8px";
    audit.onclick = async () => {
      await runDesktopAudit();
      openApp("settings", true);
    };
    block.append(scrub, audit);
    body.appendChild(block);
    return;
  }

  if (settingsView === "sound") {
    titleEl.textContent = "Sound & Vibration";
    const block = el("div", "section-block");
    block.appendChild(el("div", "kv-line", "Media Volume: 70%"));
    block.appendChild(el("div", "kv-line", "Ring & Notification Volume: 80%"));
    block.appendChild(
      makeToggleRow(
        "Do Not Disturb",
        "Silence calls and notifications except starred contacts",
        false,
        "Active",
        "Off",
        true,
        () => {
          triggerHaptic(8);
          openApp("settings", true);
        }
      )
    );
    block.appendChild(
      makeToggleRow(
        "Haptic Touch Intensity",
        "Linear motor feedback on taps and gestures",
        true,
        "Crisp",
        "Off",
        true,
        () => {
          triggerHaptic(12);
          openApp("settings", true);
        }
      )
    );
    body.appendChild(block);
    return;
  }

  if (settingsView === "battery") {
    titleEl.textContent = "Battery & Saver";
    const block = el("div", "section-block");
    const qt = osState.phone?.quickToggles || {};
    block.appendChild(el("div", "kv-line", "Battery Level: 98% · Estimated 34h remaining"));
    block.appendChild(el("div", "kv-line", "Power Profile: Balanced (schedutil)"));
    block.appendChild(
      makeToggleRow(
        "Battery Saver Mode",
        "Restricts background processes & pauses mixnet chaff",
        Boolean(qt.batterySaver),
        "On",
        "Off",
        false,
        async () => {
          applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ batterySaver: !qt.batterySaver }) }));
          openApp("settings", true);
        }
      )
    );
    block.appendChild(
      makeToggleRow(
        "Adaptive Battery",
        "Optimize power for frequently used background workers",
        true,
        "Active",
        "Off",
        true,
        () => openApp("settings", true)
      )
    );
    body.appendChild(block);
    return;
  }

  if (settingsView === "storage") {
    titleEl.textContent = "Storage & Memory";
    const block = el("div", "section-block");
    block.appendChild(el("div", "kv-line", "Internal Storage: 32.4 GB used of 128 GB (25%)"));
    block.appendChild(el("div", "kv-line", "System & AOSP partitions: 14.8 GB"));
    block.appendChild(el("div", "kv-line", `Volatile RAM Quarantine: ${osState.memQuarantine} zeroed slots`));
    const scrubBtn = el("button", "btn btn-primary btn-block", "Scrub RAM & Clear Volatile Cache");
    scrubBtn.type = "button";
    scrubBtn.style.marginTop = "10px";
    scrubBtn.onclick = async () => {
      applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
      openApp("settings", true);
    };
    block.appendChild(scrubBtn);
    body.appendChild(block);
    return;
  }

  if (settingsView === "accessibility") {
    titleEl.textContent = "Accessibility";
    const block = el("div", "section-block");
    const scaleRow = el("div", "cpu-control-row");
    scaleRow.style.padding = "10px 0";
    const scaleLbl = el("div", "slider-label-row");
    const scaleVal = el("span", "mono tabular", `${Math.round((prefs.iconScale ?? 1) * 100)}%`);
    scaleLbl.append(el("small", "", "App & Display Scale"), scaleVal);
    const scaleInput = el("input", "");
    scaleInput.type = "range";
    scaleInput.min = "85";
    scaleInput.max = "115";
    scaleInput.value = String(Math.round((prefs.iconScale ?? 1) * 100));
    scaleInput.oninput = (e) => {
      prefs.iconScale = Number(e.target.value) / 100;
      scaleVal.textContent = `${e.target.value}%`;
      savePrefs();
      applyUiPrefs();
    };
    scaleRow.append(scaleLbl, scaleInput);
    block.appendChild(scaleRow);

    block.appendChild(
      makeToggleRow("High Contrast Text", "Enhanced typography weight for legibility", false, "On", "Off", false, () => openApp("settings", true))
    );
    block.appendChild(
      makeToggleRow("Touch Feedback Haptics", "Tactile vibration on system buttons", true, "On", "Off", true, () => openApp("settings", true))
    );
    body.appendChild(block);
    return;
  }

  if (settingsView === "updates") {
    titleEl.textContent = "Updates & Fastboot";
    renderFastbootManager(body, () => openApp("settings", true));
    const openKitBtn = el("button", "btn btn-secondary btn-block", "Inspect OS Build & Android Blueprints →");
    openKitBtn.type = "button";
    openKitBtn.onclick = () => {
      memTab = "build";
      openApp("memory");
    };
    body.appendChild(openKitBtn);
    return;
  }

  if (settingsView === "profiles") {
    titleEl.textContent = "User Profiles";
    const infoCard = el("div", "section-block");
    const feedback = el("p", "muted-note", "");
    feedback.style.marginTop = "6px";
    const setFeedback = (msg, color = "#38bdf8") => {
      feedback.textContent = msg;
      feedback.style.color = color;
    };
    infoCard.append(
      el("div", "section-title", "Isolated Profile Sandbox"),
      el("p", "muted-note", "Switch between isolated spaces with independent clipboard, sensor, and network policies. Exiting Burner wipes its volatile data automatically."),
      feedback
    );
    body.appendChild(infoCard);

    const listWrap = el("div", "section-block");
    listWrap.appendChild(el("p", "muted-note", "Loading profiles..."));
    body.appendChild(listWrap);

    const NET_CYCLE = ["balanced", "strict", "paranoid"];

    const renderProfiles = (data) => {
      clearNode(listWrap);
      const activeId = data.activeId || "personal";
      const items = Array.isArray(data.items) ? data.items : [];
      items.forEach((p) => {
        const isActive = p.id === activeId;
        const card = el("div", "section-block");
        card.style.marginBottom = "10px";
        card.style.borderColor = isActive ? p.accent : "rgba(148,163,184,0.18)";
        card.style.boxShadow = isActive ? `0 0 0 1px ${p.accent}55` : "none";

        const head = el("div", "row");
        const labelCol = el("div", "row-label");
        const nameRow = el("span", "", `${p.name}${isActive ? " · Active" : ""}`);
        nameRow.style.color = isActive ? p.accent : "";
        nameRow.style.fontWeight = "700";
        labelCol.append(
          nameRow,
          el("small", "", `${p.storageUsedMb} / ${p.storageQuotaMb} MB · Net: ${p.networkMode}`)
        );
        const switchBtn = el("button", isActive ? "btn btn-secondary" : "btn btn-primary", isActive ? "Active" : "Switch");
        switchBtn.type = "button";
        switchBtn.disabled = isActive;
        switchBtn.onclick = async () => {
          try {
            const res = await apiRequest("/api/profiles/switch", {
              method: "POST",
              body: JSON.stringify({ profileId: p.id }),
            });
            if (res.status) applyState(res.status);
            renderProfiles(res.profiles);
            setFeedback(`Switched to ${p.name} profile`, p.ephemeral ? "#f59e0b" : "#34d399");
          } catch (err) {
            setFeedback(err.message || "Profile switch failed", "#f87171");
          }
        };
        head.append(labelCol, switchBtn);
        card.appendChild(head);

        const desc = el("p", "muted-note", p.description);
        desc.style.marginTop = "6px";
        card.appendChild(desc);

        card.appendChild(
          makeToggleRow(
            "Isolate Clipboard",
            "Block copy/paste leaking to other profiles",
            Boolean(p.clipboardIsolated),
            "Isolated",
            "Shared",
            true,
            async () => {
              const res = await apiRequest("/api/profiles/update", {
                method: "POST",
                body: JSON.stringify({ profileId: p.id, clipboardIsolated: !p.clipboardIsolated }),
              });
              if (res.status) applyState(res.status);
              renderProfiles(res.profiles);
            }
          )
        );
        card.appendChild(
          makeToggleRow(
            "Restrict Sensors",
            "Cut camera, mic & location on entry",
            Boolean(p.restrictSensors),
            "Strict",
            "Standard",
            true,
            async () => {
              const res = await apiRequest("/api/profiles/update", {
                method: "POST",
                body: JSON.stringify({ profileId: p.id, restrictSensors: !p.restrictSensors }),
              });
              if (res.status) applyState(res.status);
              renderProfiles(res.profiles);
            }
          )
        );

        const netRow = el("div", "row");
        const netLabel = el("div", "row-label");
        netLabel.append(el("span", "", "Network Isolation"), el("small", "", `Policy: ${p.networkMode}`));
        const netBtn = el("button", "btn btn-secondary", "Cycle");
        netBtn.type = "button";
        netBtn.onclick = async () => {
          const nextMode = NET_CYCLE[(NET_CYCLE.indexOf(p.networkMode) + 1) % NET_CYCLE.length];
          const res = await apiRequest("/api/profiles/update", {
            method: "POST",
            body: JSON.stringify({ profileId: p.id, networkMode: nextMode }),
          });
          if (res.status) applyState(res.status);
          renderProfiles(res.profiles);
          setFeedback(`${p.name} network mode set to ${nextMode}`, "#38bdf8");
        };
        netRow.append(netLabel, netBtn);
        card.appendChild(netRow);

        if (p.vault) {
          const vBox = el("div", "");
          vBox.style.marginTop = "10px";
          vBox.style.paddingTop = "10px";
          vBox.style.borderTop = "1px solid rgba(148,163,184,0.16)";
          vBox.style.display = "flex";
          vBox.style.flexDirection = "column";
          vBox.style.gap = "6px";

          vBox.append(
            el("div", "section-title", "Cryptographic Storage Vault"),
            el("div", "muted-note", `${p.vault.algorithm} · Key ${p.vault.keyId} · Epoch ${p.vault.epoch} (${p.vault.itemCount} items)`)
          );

          const formRow = el("div", "");
          formRow.style.display = "flex";
          formRow.style.gap = "6px";
          formRow.style.flexWrap = "wrap";
          const lblIn = el("input", "text-input");
          lblIn.type = "text";
          lblIn.placeholder = "Label (e.g. Token)";
          lblIn.style.flex = "1";
          lblIn.style.minWidth = "110px";
          const secIn = el("input", "text-input");
          secIn.type = "password";
          secIn.placeholder = "Secret value";
          secIn.style.flex = "1";
          secIn.style.minWidth = "120px";
          const encBtn = el("button", "btn btn-primary", "Encrypt");
          encBtn.type = "button";
          encBtn.onclick = async () => {
            const label = lblIn.value.trim();
            const secret = secIn.value;
            if (!label || !secret) return;
            const res = await apiRequest(`/api/profiles/${encodeURIComponent(p.id)}/vault`, {
              method: "POST",
              body: JSON.stringify({ label, secret }),
            });
            if (res.status) applyState(res.status);
            renderProfiles(res.profiles);
            setFeedback(`Encrypted '${label}' with ${p.name} key (${res.vault.keyId.slice(0, 8)})`, "#34d399");
          };
          formRow.append(lblIn, secIn, encBtn);
          vBox.appendChild(formRow);

          (p.vault.items || []).slice(0, 4).forEach((it) => {
            const row = el("div", "row");
            const lCol = el("div", "row-label");
            lCol.append(el("span", "", it.label), el("small", "", `IV ${it.ivPreview}… · ${it.bytes}B · ${it.createdAt}`));
            const actions = el("div", "");
            actions.style.display = "flex";
            actions.style.gap = "4px";
            const decBtn = el("button", "btn btn-secondary", "Unlock");
            decBtn.type = "button";
            decBtn.onclick = async () => {
              const res = await apiRequest(`/api/profiles/${encodeURIComponent(p.id)}/vault/${encodeURIComponent(it.id)}/decrypt`, {
                method: "POST",
                body: JSON.stringify({}),
              });
              setFeedback(`${p.name}/${it.label}: ${res.plaintext}`, "#34d399");
            };
            const otherId = p.id === "personal" ? "work" : "personal";
            const xBtn = el("button", "btn btn-secondary", `Test ${otherId}`);
            xBtn.type = "button";
            xBtn.onclick = async () => {
              try {
                await apiRequest(`/api/profiles/${encodeURIComponent(p.id)}/vault/${encodeURIComponent(it.id)}/decrypt`, {
                  method: "POST",
                  body: JSON.stringify({ testAsProfileId: otherId }),
                });
              } catch (err) {
                setFeedback(err.message || `Blocked: ${otherId} key rejected`, "#f59e0b");
              }
            };
            const delBtn = el("button", "btn btn-danger", "×");
            delBtn.type = "button";
            delBtn.onclick = async () => {
              const res = await apiRequest(`/api/profiles/${encodeURIComponent(p.id)}/vault/${encodeURIComponent(it.id)}`, {
                method: "DELETE",
              });
              renderProfiles(res.profiles);
              setFeedback(`Deleted '${it.label}' from ${p.name} vault`, "#94a3b8");
            };
            actions.append(decBtn, xBtn, delBtn);
            row.append(lCol, actions);
            vBox.appendChild(row);
          });

          card.appendChild(vBox);
        }

        const catalog = Array.isArray(data.appCatalog) ? data.appCatalog : [];
        if (catalog.length > 0) {
          const appWrap = el("div", "");
          appWrap.style.marginTop = "10px";
          appWrap.style.paddingTop = "10px";
          appWrap.style.borderTop = "1px solid rgba(148,163,184,0.16)";
          const appSet = new Set(Array.isArray(p.appVault) ? p.appVault : []);
          appWrap.appendChild(el("div", "section-title", `Isolated App Vault (${appSet.size}/${catalog.length})`));
          const chipGrid = el("div", "");
          chipGrid.style.display = "flex";
          chipGrid.style.flexWrap = "wrap";
          chipGrid.style.gap = "6px";
          chipGrid.style.marginTop = "6px";
          catalog.forEach((appMeta) => {
            const enabled = appSet.has(appMeta.id);
            const chip = el("button", enabled ? "btn btn-primary" : "btn btn-secondary", `${enabled ? "✓ " : ""}${appMeta.label}`);
            chip.type = "button";
            chip.style.padding = "4px 8px";
            chip.style.fontSize = "11px";
            chip.onclick = async () => {
              const res = await apiRequest(`/api/profiles/${encodeURIComponent(p.id)}/apps/toggle`, {
                method: "POST",
                body: JSON.stringify({ appId: appMeta.id }),
              });
              if (res.status) applyState(res.status);
              renderProfiles(res.profiles);
            };
            chipGrid.appendChild(chip);
          });
          appWrap.appendChild(chipGrid);
          card.appendChild(appWrap);
        }

        if (p.id === "burner") {
          const burnerWrap = el("div", "");
          burnerWrap.style.marginTop = "10px";
          burnerWrap.style.display = "flex";
          burnerWrap.style.flexDirection = "column";
          burnerWrap.style.gap = "8px";

          const noteRow = el("div", "");
          noteRow.style.display = "flex";
          noteRow.style.gap = "6px";
          const noteInput = el("input", "text-input");
          noteInput.type = "text";
          noteInput.placeholder = "Add volatile burner note...";
          noteInput.style.flex = "1";
          const addNoteBtn = el("button", "btn btn-secondary", "Save");
          addNoteBtn.type = "button";
          addNoteBtn.onclick = async () => {
            const val = noteInput.value.trim();
            if (!val) return;
            const res = await apiRequest("/api/profiles/burner/note", {
              method: "POST",
              body: JSON.stringify({ text: val }),
            });
            if (res.status) applyState(res.status);
            renderProfiles(res.profiles);
            setFeedback("Saved volatile Burner note", "#f59e0b");
          };
          noteRow.append(noteInput, addNoteBtn);
          burnerWrap.appendChild(noteRow);

          const notes = Array.isArray(data.burnerNotes) ? data.burnerNotes : [];
          if (notes.length > 0) {
            notes.slice(0, 4).forEach((n) => {
              burnerWrap.appendChild(el("div", "muted-note", `• ${n.text}`));
            });
          } else {
            burnerWrap.appendChild(el("div", "muted-note", `Volatile storage clean · Total wipes: ${p.wipeCount || 0}`));
          }

          const wipeBtn = el("button", "btn btn-danger btn-block", `Crypto-Shred Burner (${notes.length} notes · ${(p.vault && p.vault.itemCount) || 0} secrets)`);
          wipeBtn.type = "button";
          wipeBtn.onclick = async () => {
            const res = await apiRequest("/api/profiles/burner/wipe", { method: "POST" });
            if (res.status) applyState(res.status);
            renderProfiles(res.profiles);
            setFeedback(`Burner shredded · rotated to key epoch ${res.newKeyEpoch} (${res.newKeyId.slice(0, 8)})`, "#34d399");
          };
          burnerWrap.appendChild(wipeBtn);
          card.appendChild(burnerWrap);
        }

        listWrap.appendChild(card);
      });
    };

    apiRequest("/api/profiles")
      .then(renderProfiles)
      .catch(() => {
        clearNode(listWrap);
        listWrap.appendChild(el("p", "muted-note", "Unable to load profile state."));
      });
    return;
  }

  if (settingsView === "system") {
    titleEl.textContent = "System, Backup & Install";

    // 1. Theme & Appearance Quick Controls
    const themeCard = el("div", "section-block");
    themeCard.appendChild(el("div", "section-title", "Appearance & Theme"));
    themeCard.appendChild(
      makeToggleRow(
        "Light Theme",
        `Current palette: ${prefs.harmony || "default"} · Status bar: ${prefs.batteryStyle || "percentage"}`,
        Boolean(prefs.themeLight),
        "Light",
        "Dark",
        false,
        () => {
          prefs.themeLight = !prefs.themeLight;
          savePrefs(prefs);
          applyUiPrefs();
          openApp("settings", true);
        }
      )
    );
    const dispBtn = el("button", "btn btn-secondary btn-block", "Open Display, Wallpaper & Harmony →");
    dispBtn.type = "button";
    dispBtn.style.marginTop = "6px";
    dispBtn.onclick = () => {
      settingsView = "display";
      openApp("settings", true);
    };
    themeCard.appendChild(dispBtn);
    body.appendChild(themeCard);

    // 2. Client-Side Encrypted Local Backup & Restore (PBKDF2 + AES-256-GCM)
    const bakCard = el("div", "section-block");
    bakCard.appendChild(el("div", "section-title", "Encrypted Settings Backup"));
    bakCard.appendChild(el("p", "muted-note", "Encrypts your theme, layout, and shell preferences locally in your browser using PBKDF2 (100k SHA-256) + AES-256-GCM. Your passphrase never leaves this device."));

    const passInput = el("input", "text-input");
    passInput.type = "password";
    passInput.placeholder = "Backup passphrase (min 6 chars)";
    passInput.style.marginTop = "6px";
    bakCard.appendChild(passInput);

    const btnRow = el("div", "pq-btn-row");
    btnRow.style.marginTop = "8px";

    const exportBtn = el("button", "btn btn-primary", "Export .enc.json");
    exportBtn.type = "button";
    exportBtn.onclick = async () => {
      const pass = passInput.value;
      if (!pass || pass.length < 6) {
        backupStatusMsg = "Enter a passphrase of at least 6 characters.";
        backupStatusError = true;
        openApp("settings", true);
        return;
      }
      try {
        const enc = new TextEncoder();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const baseKey = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
        const aesKey = await crypto.subtle.deriveKey(
          { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
          baseKey,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt"]
        );
        const payload = enc.encode(JSON.stringify({ app: "callidus-os", version: 1, exportedAt: new Date().toISOString(), prefs }));
        const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, payload);
        const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
        const bundle = {
          format: "callidus-encrypted-backup-v1",
          kdf: "PBKDF2-SHA256-100000",
          cipher: "AES-256-GCM",
          salt: toB64(salt),
          iv: toB64(iv),
          ciphertext: toB64(ct),
        };
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "callidus-backup.enc.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        backupStatusMsg = "Encrypted backup exported (callidus-backup.enc.json).";
        backupStatusError = false;
      } catch (_err) {
        backupStatusMsg = "Backup encryption failed in this browser context.";
        backupStatusError = true;
      }
      openApp("settings", true);
    };

    const importLabel = el("label", "btn btn-secondary", "Restore Backup");
    importLabel.style.textAlign = "center";
    importLabel.style.cursor = "pointer";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,application/json";
    fileInput.style.display = "none";
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const pass = passInput.value;
      if (!pass || pass.length < 6) {
        backupStatusMsg = "Enter the backup passphrase before restoring.";
        backupStatusError = true;
        openApp("settings", true);
        return;
      }
      try {
        const bundle = JSON.parse(await file.text());
        const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
        const enc = new TextEncoder();
        const baseKey = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
        const aesKey = await crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: fromB64(bundle.salt), iterations: 100000, hash: "SHA-256" },
          baseKey,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"]
        );
        const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(bundle.iv) }, aesKey, fromB64(bundle.ciphertext));
        const parsed = JSON.parse(new TextDecoder().decode(pt));
        if (!parsed || typeof parsed.prefs !== "object") throw new Error("Invalid payload");
        prefs = { ...DEFAULT_PREFS, ...parsed.prefs };
        savePrefs(prefs);
        applyUiPrefs();
        backupStatusMsg = "Encrypted backup restored & applied.";
        backupStatusError = false;
      } catch (_err) {
        backupStatusMsg = "Restore failed — check passphrase or backup file.";
        backupStatusError = true;
      }
      openApp("settings", true);
    };
    importLabel.appendChild(fileInput);
    btnRow.append(exportBtn, importLabel);
    bakCard.appendChild(btnRow);

    if (backupStatusMsg) {
      const msgBox = el("div", `pq-result-box ${backupStatusError ? "tampered" : "verified"}`, backupStatusMsg);
      msgBox.style.marginTop = "8px";
      bakCard.appendChild(msgBox);
    }
    body.appendChild(bakCard);

    // 2b. Automated Encrypted Server Snapshots & Local JSON Persistence
    const snapCard = el("div", "section-block");
    const snapHead = el("div", "sensor-card-head");
    const snapTitle = el("div", "section-title", "Automated Encrypted Snapshots");
    snapTitle.style.margin = "0";
    const autoSnapBtn = el("button", "toggle-btn safe", "Auto On");
    autoSnapBtn.type = "button";
    snapHead.append(snapTitle, autoSnapBtn);
    snapCard.appendChild(snapHead);

    const persistLine = el("small", "muted-note mono", "Local persistence: data/callidus-state.json");
    persistLine.style.display = "block";
    persistLine.style.marginTop = "4px";
    snapCard.appendChild(persistLine);

    const schedRow = el("div", "pq-btn-row");
    schedRow.style.marginTop = "8px";
    const intSel = el("select", "text-input");
    [15, 30, 60, 360].forEach((m) => {
      const o = el("option", "", m >= 60 ? `Every ${m / 60}h` : `Every ${m}m`);
      o.value = String(m);
      intSel.appendChild(o);
    });
    const retSel = el("select", "text-input");
    [4, 8, 12, 20].forEach((r) => {
      const o = el("option", "", `Keep ${r}`);
      o.value = String(r);
      retSel.appendChild(o);
    });
    const saveSchedBtn = el("button", "glass-widget-btn", "Save Rule");
    saveSchedBtn.type = "button";
    schedRow.append(intSel, retSel, saveSchedBtn);
    snapCard.appendChild(schedRow);

    const labelInp = el("input", "text-input");
    labelInp.type = "text";
    labelInp.placeholder = "Snapshot label (optional)";
    labelInp.style.marginTop = "8px";
    const snapPassInp = el("input", "text-input");
    snapPassInp.type = "password";
    snapPassInp.placeholder = "Optional passphrase (min 6 chars, for PBKDF2 lock)";
    snapPassInp.style.marginTop = "6px";
    const createSnapBtn = el("button", "btn btn-primary btn-block", "Create Encrypted Snapshot");
    createSnapBtn.type = "button";
    createSnapBtn.style.marginTop = "8px";
    const snapMsg = el("div", "");
    snapMsg.style.marginTop = "6px";
    const snapList = el("div", "vendor-blob-list");
    snapList.style.marginTop = "8px";
    snapCard.append(labelInp, snapPassInp, createSnapBtn, snapMsg, snapList);

    let snapCfg = { autoEnabled: true, intervalMinutes: 60, retention: 8, lastBackupAt: null };

    const showSnapMsg = (text, isErr = false) => {
      clearNode(snapMsg);
      if (!text) return;
      snapMsg.appendChild(el("div", `pq-result-box ${isErr ? "tampered" : "verified"}`, text));
    };

    const renderSnapshotsData = (data) => {
      if (data?.config) {
        snapCfg = { ...snapCfg, ...data.config };
        autoSnapBtn.textContent = snapCfg.autoEnabled ? "Auto On" : "Paused";
        autoSnapBtn.className = `toggle-btn ${snapCfg.autoEnabled ? "safe" : "warn"}`;
        intSel.value = String(snapCfg.intervalMinutes);
        retSel.value = String(snapCfg.retention);
      }
      if (data?.persistence) {
        const ts = data.persistence.persistedUpdatedAt
          ? data.persistence.persistedUpdatedAt.replace("T", " ").slice(0, 19) + " UTC"
          : "ready";
        persistLine.textContent = `Persisted: ${data.persistence.file} (${ts})`;
      }
      clearNode(snapList);
      const items = data?.snapshots || [];
      if (!items.length) {
        snapList.appendChild(el("small", "muted-note", "No encrypted snapshots stored yet."));
        return;
      }
      items.forEach((sn) => {
        const row = el("div", "vendor-blob-row");
        const meta = el("div", "vendor-blob-meta");
        const when = (sn.createdAt || "").replace("T", " ").slice(0, 19);
        const kb = `${Math.max(1, Math.round((sn.bytes || 0) / 1024))} KB`;
        meta.append(
          el("strong", "", `${sn.label} · ${sn.reason.toUpperCase()}`),
          el("small", "mono", `${when} · ${sn.passphraseProtected ? "PBKDF2" : "HKDF"} · ${kb} · ${String(sn.sha256 || "").slice(0, 10)}`)
        );
        const acts = el("div", "sensor-btn-group");
        const restBtn = el("button", "glass-widget-btn", "Restore");
        restBtn.type = "button";
        restBtn.onclick = async () => {
          try {
            const res = await apiRequest(`/api/backups/${encodeURIComponent(sn.id)}/restore`, {
              method: "POST",
              body: JSON.stringify({ passphrase: snapPassInp.value }),
            });
            if (res.status) applyState(res.status);
            renderSnapshotsData(res);
            showSnapMsg(`Restored '${sn.label}' (pre-restore safety copy saved).`, false);
          } catch (err) {
            showSnapMsg(err.message || "Restore failed.", true);
          }
        };
        const dlBtn = el("a", "glass-widget-btn", "↓");
        dlBtn.href = `/api/backups/${encodeURIComponent(sn.id)}/download`;
        dlBtn.setAttribute("download", `${sn.id}.enc.json`);
        dlBtn.style.textDecoration = "none";
        const delBtn = el("button", "glass-widget-btn", "×");
        delBtn.type = "button";
        delBtn.onclick = async () => {
          try {
            const res = await apiRequest(`/api/backups/${encodeURIComponent(sn.id)}`, { method: "DELETE" });
            renderSnapshotsData(res);
            showSnapMsg("Snapshot deleted.", false);
          } catch (err) {
            showSnapMsg(err.message || "Delete failed.", true);
          }
        };
        acts.append(restBtn, dlBtn, delBtn);
        row.append(meta, acts);
        snapList.appendChild(row);
      });
    };

    const loadSnapshots = () =>
      apiRequest("/api/backups").then(renderSnapshotsData).catch(() => {});

    autoSnapBtn.onclick = async () => {
      try {
        const res = await apiRequest("/api/backups/config", {
          method: "POST",
          body: JSON.stringify({ autoEnabled: !snapCfg.autoEnabled }),
        });
        renderSnapshotsData(res);
      } catch (err) {
        showSnapMsg(err.message || "Update failed.", true);
      }
    };
    saveSchedBtn.onclick = async () => {
      try {
        const res = await apiRequest("/api/backups/config", {
          method: "POST",
          body: JSON.stringify({
            intervalMinutes: Number(intSel.value),
            retention: Number(retSel.value),
          }),
        });
        renderSnapshotsData(res);
        showSnapMsg("Auto-backup schedule saved to local JSON.", false);
      } catch (err) {
        showSnapMsg(err.message || "Save failed.", true);
      }
    };
    createSnapBtn.onclick = async () => {
      createSnapBtn.disabled = true;
      try {
        const res = await apiRequest("/api/backups/create", {
          method: "POST",
          body: JSON.stringify({
            label: labelInp.value.trim() || "Manual Snapshot",
            passphrase: snapPassInp.value,
          }),
        });
        labelInp.value = "";
        renderSnapshotsData(res);
        showSnapMsg(`Snapshot '${res.snapshot.label}' encrypted & stored.`, false);
      } catch (err) {
        showSnapMsg(err.message || "Snapshot failed.", true);
      } finally {
        createSnapBtn.disabled = false;
      }
    };

    loadSnapshots();
    body.appendChild(snapCard);

    // 3. Installable App (PWA) & Offline Cache
    const pwaCard = el("div", "section-block");
    pwaCard.appendChild(el("div", "section-title", "App Install & Offline Mode"));
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    pwaCard.appendChild(el("div", "kv-line", `Install State: ${isStandalone ? "Installed (Standalone)" : "Browser Tab"}`));
    pwaCard.appendChild(el("div", "kv-line", `Connection: ${navigator.onLine ? "Online" : "Offline (Cached Shell)"}`));
    pwaCard.appendChild(el("div", "kv-line", `Service Worker: ${"serviceWorker" in navigator ? "Supported" : "Unavailable"}`));

    const triggerInstallBtn = el("button", "btn btn-primary btn-block", isStandalone ? "Already Installed" : "Install Callidus OS App");
    triggerInstallBtn.type = "button";
    triggerInstallBtn.disabled = isStandalone;
    triggerInstallBtn.style.marginTop = "8px";
    triggerInstallBtn.onclick = () => {
      const globalBtn = document.getElementById("installAppBtn");
      if (globalBtn) globalBtn.click();
    };
    pwaCard.appendChild(triggerInstallBtn);

    const clearCacheBtn = el("button", "btn btn-secondary btn-block", "Clear Offline Cache & Reload");
    clearCacheBtn.type = "button";
    clearCacheBtn.style.marginTop = "6px";
    clearCacheBtn.onclick = async () => {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    };
    pwaCard.appendChild(clearCacheBtn);
    body.appendChild(pwaCard);

    // 4. Region & Panic Actions
    const sysCard = el("div", "section-block");
    sysCard.appendChild(el("div", "kv-line", "Language & Region: English (United States)"));
    sysCard.appendChild(el("div", "kv-line", `AOSP Build Target: Callidus OS v${osState.version} (ARM64)`));
    const vaultBtn = el("button", "btn btn-secondary btn-block", "Verify Encrypted Vault Seed Backup");
    vaultBtn.type = "button";
    vaultBtn.style.marginTop = "8px";
    vaultBtn.onclick = () => openApp("vault");
    const wipeBtn = el("button", "btn btn-danger btn-block", "Reset & Trigger Duress Decoy Wipe");
    wipeBtn.type = "button";
    wipeBtn.style.marginTop = "8px";
    wipeBtn.onclick = async () => {
      applyState(await apiRequest("/api/lock", { method: "POST" }));
      showScreen("lockScreen");
    };
    sysCard.append(vaultBtn, wipeBtn);
    body.appendChild(sysCard);
    return;
  }

  if (settingsView === "kernel") {
    titleEl.textContent = "Linux Kernel";
    const kc = osState.kernelConfig;
    if (!kc) {
      body.appendChild(el("p", "muted-note", "Kernel configuration unavailable."));
      return;
    }

    const docBtn = el("button", "btn btn-secondary btn-block", "📖 Kernel Hardening & Governor Documentation (Markdown Guide)");
    docBtn.type = "button";
    docBtn.style.marginBottom = "10px";

    let showDoc = false;
    const docCard = el("div", "section-block hidden");
    docCard.style.fontSize = "12px";
    docCard.style.lineHeight = "1.5";
    docCard.style.background = "var(--surface-elevated)";
    docCard.style.border = "1px solid var(--border-strong)";

    docBtn.onclick = () => {
      showDoc = !showDoc;
      docCard.classList.toggle("hidden", !showDoc);
      docBtn.textContent = showDoc ? "📖 Hide Kernel Documentation" : "📖 Kernel Hardening & Governor Documentation (Markdown Guide)";
    };

    docCard.innerHTML = `
      <h4 style="margin:0 0 6px 0; color:var(--accent);">Callidus OS Kernel Documentation & Hardening Guide</h4>
      <p style="margin:0 0 8px 0; color:var(--muted);">This markdown reference details the CPU frequency scaling governors, Linux Security Module (LSM) hooks, and sysctl hardening flags enforced in Callidus OS.</p>
      
      <h5 style="margin:10px 0 4px 0; color:var(--text);">1. CPU Governor Profiles</h5>
      <ul style="margin:0 0 10px 16px; padding:0; color:var(--muted);">
        <li><strong>schedutil:</strong> Balanced scheduler-driven DVFS scaling. Dynamically scales frequencies based on task sched-util metrics.</li>
        <li><strong>powersave:</strong> Locks frequency floor to minimum state for maximum battery endurance and minimal thermal output.</li>
        <li><strong>conservative:</strong> Gradual frequency ramp-up curve to prevent sudden thermal spikes during bursty workloads.</li>
        <li><strong>performance:</strong> Maximum clock speeds for low-latency bursts, bypassing energy-saving power states.</li>
      </ul>

      <h5 style="margin:10px 0 4px 0; color:var(--text);">2. Linux Security Module (LSM) Hooks</h5>
      <ul style="margin:0 0 10px 16px; padding:0; color:var(--muted);">
        <li><strong>SELinux (Enforcing):</strong> Mandatory Access Control enforcing strict separation between Android application domains and device nodes.</li>
        <li><strong>AppArmor:</strong> Profile-based LSM safeguarding container and background sandbox processes.</li>
        <li><strong>Lockdown LSM (Confidentiality):</strong> Blocks raw /dev/mem inspection, kexec kernel replacement, and unsigned kernel module reads.</li>
        <li><strong>Yama ptrace:</strong> Restricts process memory inspection and attachment to privileged debuggers.</li>
        <li><strong>Landlock:</strong> Unprivileged filesystem sandboxing for zero-trust background workers.</li>
      </ul>

      <h5 style="margin:10px 0 4px 0; color:var(--text);">3. Kernel Hardening Sysctl Flags</h5>
      <ul style="margin:0 0 4px 16px; padding:0; color:var(--muted);">
        <li><strong>kernel.kptr_restrict = 2:</strong> Completely hides kernel symbol addresses from unprivileged users to mitigate pointer leak exploits.</li>
        <li><strong>kernel.dmesg_restrict = 1:</strong> Restricts unprivileged access to kernel ring buffer log diagnostics.</li>
        <li><strong>kernel.unprivileged_bpf_disabled = 1:</strong> Blocks unprivileged eBPF JIT loading to prevent kernel attack surface expansion.</li>
        <li><strong>kernel.io_uring_disabled = 2:</strong> Disables the io_uring asynchronous I/O interface to prevent kernel vulnerability exploits.</li>
        <li><strong>kernel.randomize_va_space = 2:</strong> Full Address Space Layout Randomization (ASLR) entropy for stack, heap, and libraries.</li>
        <li><strong>vm.mmap_rnd_bits = 32:</strong> Maximum ARM64 memory mapping random offset bits.</li>
      </ul>
    `;
    body.appendChild(docBtn);
    body.appendChild(docCard);

    // 0. Interactive CPU Frequency Scaling Graph & Thermal Throttle Visualizer
    const vizBlock = el("div", "section-block cpu-viz-card");
    vizBlock.appendChild(el("div", "section-title", "CPU Frequency & Thermal Throttle"));
    const kpiStrip = el("div", "cpu-kpi-strip");
    const freqKpi = el("strong", "mono tabular", "1.68 GHz");
    const tempKpi = el("strong", "mono tabular", "46°C");
    const stateKpi = el("strong", "cool", "Nominal");
    const mkCell = (strongEl, label) => {
      const c = el("div", "cpu-kpi-cell");
      c.append(strongEl, el("small", "", label));
      return c;
    };
    kpiStrip.append(mkCell(freqKpi, "Prime Clock"), mkCell(tempKpi, "SoC Temp"), mkCell(stateKpi, "Thermal"));
    vizBlock.appendChild(kpiStrip);

    const svgNS = "http://www.w3.org/2000/svg";
    const graph = document.createElementNS(svgNS, "svg");
    graph.setAttribute("viewBox", "0 0 320 120");
    graph.setAttribute("class", "cpu-graph-svg");
    vizBlock.appendChild(graph);

    const thermalPolicy = kc.thermalPolicy || "dynamic";
    const throttleThresholdC = thermalPolicy === "aggressive" ? 70 : thermalPolicy === "disabled" ? 999 : 75;
    const thermalTrack = el("div", "thermal-bar-track");
    const thermalFill = el("div", "thermal-bar-fill");
    const limitMark = el("div", "thermal-limit-mark");
    if (thermalPolicy === "disabled") {
      limitMark.style.display = "none";
    } else {
      limitMark.style.left = `${throttleThresholdC}%`;
      limitMark.title = `Thermal throttle threshold (${throttleThresholdC}°C · ${thermalPolicy})`;
    }
    thermalTrack.append(thermalFill, limitMark);
    vizBlock.appendChild(thermalTrack);

    const loadWrap = el("div", "cpu-control-row");
    const loadHead = el("div", "slider-label-row");
    const loadVal = el("span", "mono tabular", `${cpuWorkloadPct}%`);
    loadHead.append(el("small", "", "Simulated Workload Load"), loadVal);
    const loadSlider = el("input", "");
    loadSlider.type = "range";
    loadSlider.min = "5";
    loadSlider.max = "100";
    loadSlider.value = String(cpuWorkloadPct);
    loadWrap.append(loadHead, loadSlider);

    const ambWrap = el("div", "cpu-control-row");
    const ambHead = el("div", "slider-label-row");
    const ambVal = el("span", "mono tabular", `${cpuAmbientC}°C`);
    ambHead.append(el("small", "", "Ambient Temperature"), ambVal);
    const ambSlider = el("input", "");
    ambSlider.type = "range";
    ambSlider.min = "16";
    ambSlider.max = "42";
    ambSlider.value = String(cpuAmbientC);
    ambWrap.append(ambHead, ambSlider);
    vizBlock.append(loadWrap, ambWrap);

    function computeCpuSample() {
      const gov = kc.governor || "schedutil";
      const saver = Boolean(osState.phone?.quickToggles?.batterySaver);
      const maxGHz = gov === "performance" ? 3.05 : gov === "schedutil" ? 2.65 : gov === "conservative" ? 2.15 : 1.35;
      const minGHz = gov === "performance" ? 1.8 : gov === "powersave" ? 0.55 : 0.72;
      const saverCap = saver ? 1.55 : 3.2;
      const loadFactor = cpuWorkloadPct / 100;
      const rawTarget = minGHz + (maxGHz - minGHz) * (gov === "conservative" ? Math.pow(loadFactor, 1.35) : loadFactor);
      const capped = Math.min(rawTarget, saverCap);
      const jitter = (Math.random() - 0.5) * 0.14;
      const estTemp = Math.round(cpuAmbientC + capped * 16.5 + loadFactor * 18);
      const isThrottling = estTemp >= throttleThresholdC;
      const throttleRatio = isThrottling ? Math.max(0.54, 1 - (estTemp - throttleThresholdC) * 0.025) : 1;
      const finalGHz = Math.max(0.5, Number((capped * throttleRatio + jitter).toFixed(2)));
      return { finalGHz, estTemp, isThrottling, saverCap: Math.min(maxGHz, saverCap) };
    }

    function drawCpuGraph() {
      const sample = computeCpuSample();
      cpuFreqHistory = [...cpuFreqHistory.slice(-19), sample.finalGHz];
      freqKpi.textContent = `${sample.finalGHz.toFixed(2)} GHz`;
      tempKpi.textContent = `${sample.estTemp}°C`;
      tempKpi.className = `mono tabular ${sample.isThrottling ? "throttling" : sample.estTemp >= 60 ? "warm" : "cool"}`;
      stateKpi.textContent = sample.isThrottling
        ? `Throttling (${throttleThresholdC}°C)`
        : thermalPolicy === "disabled" && sample.estTemp >= 75
        ? "Unthrottled"
        : sample.estTemp >= 60
        ? "Warm"
        : "Nominal";
      stateKpi.className = sample.isThrottling ? "throttling" : sample.estTemp >= 60 ? "warm" : "cool";
      thermalFill.style.width = `${Math.max(10, Math.min(100, sample.estTemp))}%`;

      while (graph.firstChild) graph.removeChild(graph.firstChild);
      const maxScale = 3.2;
      const w = 320;
      const h = 120;
      const pad = 12;

      const primeColor = sample.isThrottling ? "#ef4444" : "#3b82ff";
      const effColor = "#10b981";
      const defs = document.createElementNS(svgNS, "defs");

      const areaGrad = document.createElementNS(svgNS, "linearGradient");
      areaGrad.setAttribute("id", "cpuPrimeAreaGrad");
      areaGrad.setAttribute("x1", "0");
      areaGrad.setAttribute("y1", "0");
      areaGrad.setAttribute("x2", "0");
      areaGrad.setAttribute("y2", "1");
      const sTop = document.createElementNS(svgNS, "stop");
      sTop.setAttribute("offset", "0%");
      sTop.setAttribute("stop-color", primeColor);
      sTop.setAttribute("stop-opacity", "0.38");
      const sBot = document.createElementNS(svgNS, "stop");
      sBot.setAttribute("offset", "100%");
      sBot.setAttribute("stop-color", primeColor);
      sBot.setAttribute("stop-opacity", "0.02");
      areaGrad.append(sTop, sBot);
      defs.appendChild(areaGrad);

      const mkGlowFilter = (id, stdDev) => {
        const filter = document.createElementNS(svgNS, "filter");
        filter.setAttribute("id", id);
        filter.setAttribute("x", "-20%");
        filter.setAttribute("y", "-40%");
        filter.setAttribute("width", "140%");
        filter.setAttribute("height", "180%");
        const blur = document.createElementNS(svgNS, "feGaussianBlur");
        blur.setAttribute("stdDeviation", String(stdDev));
        blur.setAttribute("result", "coloredBlur");
        const merge = document.createElementNS(svgNS, "feMerge");
        const m1 = document.createElementNS(svgNS, "feMergeNode");
        m1.setAttribute("in", "coloredBlur");
        const m2 = document.createElementNS(svgNS, "feMergeNode");
        m2.setAttribute("in", "SourceGraphic");
        merge.append(m1, m2);
        filter.append(blur, merge);
        return filter;
      };
      defs.append(mkGlowFilter("cpuPrimeGlow", 2.4), mkGlowFilter("cpuEffGlow", 1.5));
      graph.appendChild(defs);

      // Grid lines
      [0.8, 1.6, 2.4, 3.0].forEach((ghz) => {
        const y = h - pad - ((ghz / maxScale) * (h - pad * 2));
        const ln = document.createElementNS(svgNS, "line");
        ln.setAttribute("x1", "0");
        ln.setAttribute("x2", String(w));
        ln.setAttribute("y1", String(y));
        ln.setAttribute("y2", String(y));
        ln.setAttribute("stroke", "rgba(148,163,184,0.16)");
        ln.setAttribute("stroke-dasharray", "3 4");
        graph.appendChild(ln);
      });

      // Throttle ceiling dashed line
      const capY = h - pad - ((sample.saverCap / maxScale) * (h - pad * 2));
      const capLine = document.createElementNS(svgNS, "line");
      capLine.setAttribute("x1", "0");
      capLine.setAttribute("x2", String(w));
      capLine.setAttribute("y1", String(capY));
      capLine.setAttribute("y2", String(capY));
      capLine.setAttribute("stroke", sample.isThrottling ? "#ef4444" : "#f59e0b");
      capLine.setAttribute("stroke-width", "1.2");
      capLine.setAttribute("stroke-dasharray", "5 4");
      if (sample.isThrottling) capLine.setAttribute("class", "telemetry-throttle-pulse");
      graph.appendChild(capLine);

      // Prime frequency smooth spline curve + gradient area
      const pts = cpuFreqHistory.map((v, i) => {
        const x = (i / Math.max(1, cpuFreqHistory.length - 1)) * (w - pad * 2) + pad;
        const y = h - pad - ((Math.min(maxScale, v) / maxScale) * (h - pad * 2));
        return [x, y];
      });
      const yBounds = [pad, h - pad];
      const primePathD = buildSmoothSplinePath(pts, 0.2, yBounds);
      const areaPath = document.createElementNS(svgNS, "path");
      areaPath.setAttribute("d", buildSmoothAreaPath(pts, h - pad, 0.2, yBounds));
      areaPath.setAttribute("fill", "url(#cpuPrimeAreaGrad)");
      graph.appendChild(areaPath);

      // Ambient outer bloom under prime spline
      const primeBloom = document.createElementNS(svgNS, "path");
      primeBloom.setAttribute("d", primePathD);
      primeBloom.setAttribute("fill", "none");
      primeBloom.setAttribute("stroke", primeColor);
      primeBloom.setAttribute("stroke-width", "5.5");
      primeBloom.setAttribute("stroke-opacity", "0.2");
      primeBloom.setAttribute("stroke-linecap", "round");
      primeBloom.setAttribute("stroke-linejoin", "round");
      graph.appendChild(primeBloom);

      const line = document.createElementNS(svgNS, "path");
      line.setAttribute("d", primePathD);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", primeColor);
      line.setAttribute("stroke-width", "2.4");
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("stroke-linejoin", "round");
      line.setAttribute("filter", "url(#cpuPrimeGlow)");
      graph.appendChild(line);

      // Efficiency core smooth spline curve (scaled ~0.58x)
      const effPts = cpuFreqHistory.map((v, i) => {
        const x = (i / Math.max(1, cpuFreqHistory.length - 1)) * (w - pad * 2) + pad;
        const y = h - pad - ((Math.min(maxScale, v * 0.58) / maxScale) * (h - pad * 2));
        return [x, y];
      });
      const effPathD = buildSmoothSplinePath(effPts, 0.2, yBounds);
      const effLine = document.createElementNS(svgNS, "path");
      effLine.setAttribute("d", effPathD);
      effLine.setAttribute("fill", "none");
      effLine.setAttribute("stroke", effColor);
      effLine.setAttribute("stroke-width", "1.7");
      effLine.setAttribute("stroke-linecap", "round");
      effLine.setAttribute("stroke-linejoin", "round");
      effLine.setAttribute("filter", "url(#cpuEffGlow)");
      graph.appendChild(effLine);

      // Pulsing live beacon dots at newest telemetry samples
      if (pts.length > 0) {
        const [lastX, lastY] = pts[pts.length - 1];
        const ring = document.createElementNS(svgNS, "circle");
        ring.setAttribute("cx", lastX.toFixed(1));
        ring.setAttribute("cy", lastY.toFixed(1));
        ring.setAttribute("r", "5.5");
        ring.setAttribute("fill", "none");
        ring.setAttribute("stroke", primeColor);
        ring.setAttribute("stroke-width", "1.8");
        ring.setAttribute("class", "telemetry-pulse-ring");
        graph.appendChild(ring);

        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("cx", lastX.toFixed(1));
        dot.setAttribute("cy", lastY.toFixed(1));
        dot.setAttribute("r", "3.4");
        dot.setAttribute("fill", "#f8fafc");
        dot.setAttribute("stroke", primeColor);
        dot.setAttribute("stroke-width", "2");
        dot.setAttribute("class", "telemetry-pulse-dot");
        graph.appendChild(dot);
      }
      if (effPts.length > 0) {
        const [ex, ey] = effPts[effPts.length - 1];
        const effDot = document.createElementNS(svgNS, "circle");
        effDot.setAttribute("cx", ex.toFixed(1));
        effDot.setAttribute("cy", ey.toFixed(1));
        effDot.setAttribute("r", "2.5");
        effDot.setAttribute("fill", effColor);
        effDot.setAttribute("stroke", "rgba(248,250,252,0.85)");
        effDot.setAttribute("stroke-width", "1.2");
        effDot.setAttribute("class", "telemetry-pulse-dot");
        graph.appendChild(effDot);
      }
    }

    loadSlider.oninput = (e) => {
      cpuWorkloadPct = Number(e.target.value);
      loadVal.textContent = `${cpuWorkloadPct}%`;
      drawCpuGraph();
    };
    ambSlider.oninput = (e) => {
      cpuAmbientC = Number(e.target.value);
      ambVal.textContent = `${cpuAmbientC}°C`;
      drawCpuGraph();
    };

    drawCpuGraph();
    if (cpuVizTimer) clearInterval(cpuVizTimer);
    cpuVizTimer = setInterval(() => {
      if (activeAppId === "settings" && settingsView === "kernel") {
        drawCpuGraph();
      } else {
        clearInterval(cpuVizTimer);
        cpuVizTimer = null;
      }
    }, 1100);
    body.appendChild(vizBlock);

    // 1. CPU Governor Profile
    const govBlock = el("div", "section-block");
    govBlock.appendChild(el("div", "section-title", "CPU Governor Profile"));
    const curGov = kc.availableGovernors?.[kc.governor];
    govBlock.appendChild(el("p", "muted-note", curGov ? `${curGov.label}: ${curGov.note}` : kc.governor));
    const govGrid = el("div", "cmd-chips");
    govGrid.style.marginTop = "10px";
    Object.keys(kc.availableGovernors || {}).forEach((govKey) => {
      const btn = el("button", `cmd-chip${kc.governor === govKey ? " active" : ""}`, govKey);
      btn.type = "button";
      if (kc.governor === govKey) {
        btn.style.borderColor = "var(--accent)";
        btn.style.color = "var(--accent)";
      }
      btn.onclick = async () => {
        applyState(
          await apiRequest("/api/kernel/governor", {
            method: "POST",
            body: JSON.stringify({ governor: govKey }),
          })
        );
        openApp("settings", true);
      };
      govGrid.appendChild(btn);
    });
    govBlock.appendChild(govGrid);
    if (osState.phone?.quickToggles?.batterySaver && kc.governor !== "powersave") {
      const hint = el("p", "muted-note", "Battery Saver is active — switching to powersave reduces clock draw further.");
      hint.style.marginTop = "8px";
      govBlock.appendChild(hint);
    }
    body.appendChild(govBlock);

    // 1.5 Automated Thermal Policy Selector
    const thermalBlock = el("div", "section-block");
    const activeThreshText = (kc.thermalPolicy || "dynamic") === "aggressive" ? "70°C Threshold" : (kc.thermalPolicy || "dynamic") === "disabled" ? "Disabled" : "75°C Threshold";
    thermalBlock.appendChild(el("div", "section-title", `Automated Thermal Policy (${activeThreshText})`));
    thermalBlock.appendChild(el("p", "muted-note", "Dynamically throttles CPU frequency ceiling when core temperatures exceed threshold."));
    const thermalGrid = el("div", "cmd-chips");
    thermalGrid.style.marginTop = "10px";
    [
      ["dynamic", "Dynamic (75°C)"],
      ["aggressive", "Aggressive (70°C)"],
      ["disabled", "Disabled"],
    ].forEach(([policyKey, policyLabel]) => {
      const active = (kc.thermalPolicy || "dynamic") === policyKey;
      const btn = el("button", `cmd-chip${active ? " active" : ""}`, policyLabel);
      btn.type = "button";
      if (active) {
        btn.style.borderColor = "var(--accent)";
        btn.style.color = "var(--accent)";
      }
      btn.onclick = async () => {
        applyState(
          await apiRequest("/api/kernel/thermal", {
            method: "POST",
            body: JSON.stringify({ policy: policyKey }),
          })
        );
        openApp("settings", true);
      };
      thermalGrid.appendChild(btn);
    });
    thermalBlock.appendChild(thermalGrid);
    body.appendChild(thermalBlock);

    // 1.75 Per-App CPU Resource Quotas (cgroup cpu.max)
    renderCpuQuotasSection(body);

    // 2. LSM Security Hooks (SELinux / AppArmor / Lockdown / Yama / Landlock)
    const lsmBlock = el("div", "section-block");
    lsmBlock.appendChild(el("div", "section-title", "LSM Security Hooks"));
    (kc.lsms || []).forEach((lsm) => {
      const row = el("div", "row");
      const lbl = el("div", "row-label");
      lbl.append(el("span", "", lsm.label), el("small", "", lsm.note));
      const sel = el("select");
      sel.style.width = "132px";
      (lsm.allowedModes || [lsm.mode]).forEach((m) => {
        const opt = el("option", "", m);
        opt.value = m;
        if (m === lsm.mode) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.onchange = async () => {
        applyState(
          await apiRequest("/api/kernel/lsm", {
            method: "POST",
            body: JSON.stringify({ lsm: lsm.id, mode: sel.value }),
          })
        );
        openApp("settings", true);
      };
      row.append(lbl, sel);
      lsmBlock.appendChild(row);
    });
    body.appendChild(lsmBlock);

    // 3. Hardening Sysctl Flags
    const sysctlList = kc.sysctl || [];
    const hardenedCount = sysctlList.filter((s) => s.value === s.hardened).length;
    const sysBlock = el("div", "section-block");
    sysBlock.appendChild(el("div", "section-title", `Kernel Hardening Sysctl (${hardenedCount}/${sysctlList.length})`));
    sysctlList.forEach((s) => {
      const isHard = s.value === s.hardened;
      const row = el("div", "row");
      const lbl = el("div", "row-label");
      const keySpan = el("span", "mono", s.key);
      keySpan.style.fontSize = "10.5px";
      lbl.append(keySpan, el("small", "", s.label));
      const btn = el("button", `toggle-btn ${isHard ? "safe" : "warn"}`, `${s.value} · ${isHard ? "Hardened" : "Relaxed"}`);
      btn.type = "button";
      btn.style.whiteSpace = "nowrap";
      btn.onclick = async () => {
        applyState(
          await apiRequest("/api/kernel/sysctl", {
            method: "POST",
            body: JSON.stringify({ key: s.key, value: isHard ? s.relaxed : s.hardened }),
          })
        );
        openApp("settings", true);
      };
      row.append(lbl, btn);
      sysBlock.appendChild(row);
    });
    body.appendChild(sysBlock);

    renderKernelDmesgSection(body);

    const buildBtn = el("button", "btn btn-secondary btn-block", "Inspect Target Kernel Config (os-build)");
    buildBtn.type = "button";
    buildBtn.onclick = () => {
      memTab = "build";
      selectedBuildFileId = "kernel-config";
      openApp("memory");
    };
    body.appendChild(buildBtn);
    return;
  }

  if (settingsView === "about") {
    titleEl.textContent = "About OS";
    const block = el("div", "section-block");
    block.appendChild(el("div", "kv-line", `Edition: Callidus OS v${osState.version} · Flagship Edition`));
    block.appendChild(el("div", "kv-line", `Attestation: ${osState.attestation}`));
    block.appendChild(el("div", "kv-line", `Active Partition: ${osState.slot} · Read-Only`));
    block.appendChild(el("p", "muted-note", "Interactive architecture simulator demonstrating hardened security, sandboxed Android compatibility, and flagship ergonomics."));
    const replay = el("button", "btn btn-primary btn-block", "Replay 3D Boot Animation");
    replay.type = "button";
    replay.style.marginTop = "10px";
    replay.onclick = () => triggerBoot3D();
    block.appendChild(replay);
    body.appendChild(block);
  }
}

function renderPermissionsManager(body, titleEl, metaEl) {
  const requests = osState.phone?.permissionRequests || [];
  const log = osState.phone?.permissionLog || [];
  const androidApps = getInstalledAndroidApps();
  const sandboxApps = osState.appCapabilities || [];

  titleEl.textContent = "Permissions";
  metaEl.textContent = requests.length ? `${requests.length} Pending` : "All Clear";

  const sensorMeta = [
    ["camera", "Camera"],
    ["mic", "Microphone"],
    ["location", "Location"],
  ];

  // 3-Column Sensor Summary Tiles (with HW kill-switch toggle + Revoke All)
  const summaryGrid = el("div", "perm-summary-grid");
  sensorMeta.forEach(([key, label]) => {
    const hwOn = Boolean(osState.sensors[key]);
    const grantedCount =
      sandboxApps.filter((a) => a[key]).length +
      androidApps.filter((a) => a.permissions?.[key]).length;

    const tile = el("div", "perm-summary-tile");
    tile.appendChild(el("strong", "", label));
    const pill = el("button", `perm-hw-pill${hwOn ? " open" : ""}`, hwOn ? "HW Open" : "HW Cut");
    pill.type = "button";
    pill.title = `Toggle global ${label} hardware kill-switch`;
    pill.onclick = async () => {
      applyState(await apiRequest(`/api/sensors/${key}/toggle`, { method: "POST" }));
      openApp("permissions", true);
    };
    tile.appendChild(pill);
    tile.appendChild(el("small", "", `${grantedCount} app${grantedCount === 1 ? "" : "s"}`));

    if (grantedCount > 0 || hwOn) {
      const rev = el("button", "deny-link", "Revoke all");
      rev.type = "button";
      rev.style.fontSize = "10px";
      rev.onclick = async () => {
        applyState(
          await apiRequest("/api/phone/permissions/revoke-sensor", {
            method: "POST",
            body: JSON.stringify({ sensor: key }),
          })
        );
        openApp("permissions", true);
      };
      tile.appendChild(rev);
    }
    summaryGrid.appendChild(tile);
  });
  body.appendChild(summaryGrid);

  renderAuditTimelineSection(body);

  // Filter Tabs: Requests, Camera, Mic, Location, History
  const tabBar = el("div", "mini-tabs");
  tabBar.setAttribute("role", "tablist");
  [
    ["requests", `Requests (${requests.length})`],
    ["camera", "Camera"],
    ["mic", "Mic"],
    ["location", "Location"],
    ["history", "History"],
  ].forEach(([id, label]) => {
    const btn = el("button", `mini-tab-btn${permTab === id ? " active" : ""}`, label);
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(permTab === id));
    btn.onclick = () => {
      permTab = id;
      openApp("permissions", true);
    };
    tabBar.appendChild(btn);
  });
  body.appendChild(tabBar);

  // Requests Queue View
  if (permTab === "requests") {
    if (!requests.length) {
      const empty = el("div", "section-block");
      empty.appendChild(el("div", "section-title", "No Pending Access Requests"));
      empty.appendChild(el("p", "muted-note", "Every camera, microphone, and location prompt has been reviewed. Global hardware kill-switches remain strictly enforced."));
      const resetBtn = el("button", "btn btn-secondary btn-block", "Simulate Sample Access Requests");
      resetBtn.type = "button";
      resetBtn.style.marginTop = "10px";
      resetBtn.onclick = async () => {
        applyState(await apiRequest("/api/phone/permissions/reset-demo", { method: "POST" }));
        openApp("permissions", true);
      };
      empty.appendChild(resetBtn);
      body.appendChild(empty);
      return;
    }

    requests.forEach((reqItem) => {
      const card = el("div", "perm-req-card");
      const head = el("div", "perm-req-head");
      const nameWrap = el("div");
      nameWrap.append(
        el("strong", "", reqItem.appName),
        el("div", "muted-note", `${reqItem.source} · ${reqItem.requestedAt}`)
      );
      const sensorLabel = reqItem.sensor === "mic" ? "Microphone" : reqItem.sensor;
      head.append(nameWrap, el("span", "perm-req-sensor", sensorLabel));
      card.appendChild(head);
      card.appendChild(el("p", "muted-note", reqItem.reason));

      if (!osState.sensors[reqItem.sensor]) {
        card.appendChild(
          el("div", "android-banner-shield", `Hardware ${sensorLabel} kill-switch is OFF — grants stay gated until you open it.`)
        );
      }

      const actions = el("div", "perm-req-actions");
      [
        ["Deny", "deny", "btn btn-danger btn-compact"],
        ["Once", "once", "btn btn-secondary btn-compact"],
        ["Allow", "allow", "btn btn-primary btn-compact"],
      ].forEach(([lbl, decision, cls]) => {
        const b = el("button", cls, lbl);
        b.type = "button";
        b.onclick = async () => {
          triggerHaptic(decision === "deny" ? 12 : 8);
          applyState(
            await apiRequest(`/api/phone/permissions/${encodeURIComponent(reqItem.id)}/decide`, {
              method: "POST",
              body: JSON.stringify({ decision }),
            })
          );
          openApp("permissions", true);
        };
        actions.appendChild(b);
      });
      card.appendChild(actions);
      body.appendChild(card);
    });
    return;
  }

  // Per-Sensor App Access List (Camera / Mic / Location)
  if (["camera", "mic", "location"].includes(permTab)) {
    const sensorKey = permTab;
    const sensorTitle = sensorKey === "mic" ? "Microphone" : sensorKey === "camera" ? "Camera" : "Location";
    const hwOn = Boolean(osState.sensors[sensorKey]);

    const hwBlock = el("div", "section-block");
    hwBlock.appendChild(
      makeToggleRow(
        `Global ${sensorTitle} Kill-Switch`,
        "Hardware upper bound across all apps",
        hwOn,
        "HW Open",
        "HW Cut",
        false,
        async () => {
          applyState(await apiRequest(`/api/sensors/${sensorKey}/toggle`, { method: "POST" }));
          openApp("permissions", true);
        }
      )
    );
    body.appendChild(hwBlock);

    const listBlock = el("div", "section-block");
    listBlock.appendChild(el("div", "section-title", `Per-App ${sensorTitle} Access`));

    sandboxApps.forEach((appCap) => {
      const allowed = Boolean(appCap[sensorKey]);
      const stateText = allowed ? (hwOn ? "Allowed" : "Gated") : "Blocked";
      const row = el("div", "row");
      const lbl = el("div", "row-label");
      lbl.append(el("span", "", appCap.label), el("small", "", `Built-in Sandbox · ${appCap.domain}`));
      const btn = el("button", `toggle-btn ${allowed ? (hwOn ? "warn" : "") : "safe"}`, stateText);
      btn.type = "button";
      btn.onclick = async () => {
        applyState(
          await apiRequest("/api/capabilities/toggle", {
            method: "POST",
            body: JSON.stringify({ appId: appCap.appId, capability: sensorKey }),
          })
        );
        openApp("permissions", true);
      };
      row.append(lbl, btn);
      listBlock.appendChild(row);
    });

    androidApps.forEach((appEntry) => {
      const allowed = Boolean(appEntry.permissions?.[sensorKey]);
      const stateText = allowed ? (hwOn ? "Allowed" : "Gated") : "Blocked";
      const row = el("div", "row");
      const lbl = el("div", "row-label");
      lbl.append(el("span", "", appEntry.name), el("small", "", `${appEntry.source}${appEntry.signed ? "" : " · Unsigned"}`));
      const btn = el("button", `toggle-btn ${allowed ? (hwOn ? "warn" : "") : "safe"}`, stateText);
      btn.type = "button";
      btn.onclick = async () => {
        applyState(
          await apiRequest(`/api/phone/android-app/${encodeURIComponent(appEntry.id)}/perm`, {
            method: "POST",
            body: JSON.stringify({ perm: sensorKey }),
          })
        );
        openApp("permissions", true);
      };
      row.append(lbl, btn);
      listBlock.appendChild(row);
    });

    body.appendChild(listBlock);
    return;
  }

  // History Audit Log View
  const histBlock = el("div", "section-block");
  histBlock.appendChild(el("div", "section-title", "Session Access Decision Log"));
  if (!log.length) {
    histBlock.appendChild(el("p", "muted-note", "No permission decisions recorded in this volatile session."));
  } else {
    log.forEach((item) => {
      const row = el("div", "perm-history-row");
      const copy = el("div");
      const sLabel = item.sensor === "mic" ? "Microphone" : item.sensor;
      copy.append(
        el("strong", "", `${item.appName} · ${sLabel}`),
        el("small", "", `${item.time} · ${item.note}`)
      );
      const decCls = /denied|revoked/i.test(item.decision) ? "denied" : /allow|once/i.test(item.decision) ? "allowed" : "";
      row.append(copy, el("span", `perm-decision-tag${decCls ? ` ${decCls}` : ""}`, item.decision));
      histBlock.appendChild(row);
    });
  }
  body.appendChild(histBlock);
}

// -------------------------------------------------------------
// Fluid Glassmorphic Home Screen Widget Stack
// -------------------------------------------------------------
function renderGlassWidgetStack() {
  const host = document.getElementById("glassWidgetStack");
  if (!host || !osState) return;
  clearNode(host);

  const pq = osState.postQuantumVault || {};
  const cg = osState.circuitGraph || { protocol: "tor", nodes: [], circuitId: "circ-init" };
  const totalLatency = (cg.nodes || []).reduce((sum, n) => sum + (Number(n.latency) || 0), 0);
  const kc = osState.kernelConfig || {};
  const weather = osState.phone?.weather;
  const estGHz = kc.governor === "performance" ? "2.48 GHz" : kc.governor === "powersave" ? "0.94 GHz" : kc.governor === "conservative" ? "1.32 GHz" : "1.68 GHz";
  const estTemp = kc.governor === "performance" ? "64°C" : kc.governor === "powersave" ? "36°C" : "46°C";

  const cards = [
    {
      title: "PQ Lattice Vault",
      tag: `Epoch #${pq.keyEpoch || 1}`,
      tagClass: "pq",
      metric: `ML-KEM-768 · ${pq.sessionsCount || 3} tunnels`,
      sub: pq.lastEnvelope ? `Last sealed: ${pq.lastEnvelope.id} (${pq.lastEnvelope.createdAt})` : "Hybrid FIPS 203/204 keys ready",
      actions: [
        ["Rotate", async () => {
          const res = await apiRequest("/api/crypto/pq-rotate", { method: "POST" });
          if (res?.status) applyState(res.status);
        }],
        ["Open", () => { shieldTab = "pq_vault"; openApp("shield"); }],
      ],
    },
    {
      title: "SoC Thermal & Quotas",
      tag: estTemp,
      tagClass: kc.governor === "performance" ? "warn" : "ok",
      metric: `${estGHz} · ${kc.governor || "schedutil"}`,
      sub: `Thermal: ${kc.thermalPolicy || "dynamic"} · ${(osState.cpuQuotas || []).filter((q) => q.throttled).length} app(s) throttled`,
      actions: [
        ["Tune", () => { settingsView = "kernel"; openApp("settings"); }],
      ],
    },
    {
      title: `${String(cg.protocol || "tor").toUpperCase()} Circuit Graph`,
      tag: `${totalLatency} ms`,
      tagClass: "ok",
      metric: `${Math.max(0, (cg.nodes || []).length - 1)} onion hops · ${cg.circuitId || "active"}`,
      sub: cg.nodes?.[1] ? `Entry: ${cg.nodes[1].nickname} (${cg.nodes[1].location})` : "Tap Rebuild for fresh path",
      actions: [
        ["Rebuild", async () => {
          const res = await apiRequest("/api/net/circuit-rebuild", { method: "POST" });
          if (res?.status) applyState(res.status);
        }],
        ["Graph", () => openApp("mixnet")],
      ],
    },
    {
      title: "Local Weather & Power",
      tag: osState.phone?.quickToggles?.batterySaver ? "Saver" : "98%",
      tagClass: osState.phone?.quickToggles?.batterySaver ? "warn" : "ok",
      metric: weather?.temp !== undefined ? `${weather.temp}° · ${weather.city}` : "Offline Forecast",
      sub: weather?.condition || "Zero-telemetry local station cache",
      actions: [
        ["Weather", () => openApp("weather")],
      ],
    },
  ];

  glassWidgetIdx = ((glassWidgetIdx % cards.length) + cards.length) % cards.length;
  const activeCard = cards[glassWidgetIdx];

  const deck = el("div", "glass-widget-deck");
  const card = el("div", "glass-widget-card");
  const head = el("div", "glass-widget-head");
  head.append(el("span", "glass-widget-title", activeCard.title), el("span", `glass-widget-tag ${activeCard.tagClass}`, activeCard.tag));

  const bodyRow = el("div", "glass-widget-body");
  const copy = el("div", "");
  copy.append(el("div", "glass-widget-metric", activeCard.metric), el("div", "glass-widget-sub", activeCard.sub));

  const actWrap = el("div", "glass-widget-actions");
  activeCard.actions.forEach(([label, handler]) => {
    const b = el("button", "glass-widget-btn", label);
    b.type = "button";
    b.onclick = (ev) => {
      ev.stopPropagation();
      handler();
    };
    actWrap.appendChild(b);
  });

  bodyRow.append(copy, actWrap);
  card.append(head, bodyRow);
  deck.appendChild(card);

  const nav = el("div", "glass-widget-nav");
  const dots = el("div", "glass-widget-dots");
  cards.forEach((_, idx) => {
    const dot = el("button", `glass-widget-dot${idx === glassWidgetIdx ? " active" : ""}`);
    dot.type = "button";
    dot.setAttribute("aria-label", `Widget ${idx + 1}`);
    dot.onclick = () => {
      glassWidgetIdx = idx;
      renderGlassWidgetStack();
    };
    dots.appendChild(dot);
  });

  const nextBtn = el("button", "glass-widget-cycle", `Next (${glassWidgetIdx + 1}/${cards.length}) ›`);
  nextBtn.type = "button";
  nextBtn.onclick = () => {
    glassWidgetIdx = (glassWidgetIdx + 1) % cards.length;
    renderGlassWidgetStack();
  };

  nav.append(dots, nextBtn);
  host.append(deck, nav);
}

// -------------------------------------------------------------
// Per-App CPU Resource Quotas (cgroup cpu.max)
// -------------------------------------------------------------
function renderCpuQuotasSection(container) {
  const quotas = osState.cpuQuotas || [];
  const block = el("div", "section-block");
  block.appendChild(el("div", "section-title", `Per-App CPU Resource Quotas (${quotas.length})`));
  block.appendChild(el("p", "muted-note", "Cap background scheduler share, adjust nice priority, and enforce thermal throttling per isolated sandbox."));

  const list = el("div", "cpu-quota-list");
  quotas.forEach((q) => {
    const item = el("div", "cpu-quota-item");
    const head = el("div", "cpu-quota-head");
    const title = el("div", "cpu-quota-title");
    title.append(el("span", "", q.label), el("small", "mono", `usage ${q.usagePct}% · cap ${q.cpuCapPct}% · nice ${q.nice}`));

    const thBtn = el("button", `toggle-btn ${q.throttled ? "warn" : "safe"}`, q.throttled ? "Throttled" : "Unthrottled");
    thBtn.type = "button";
    thBtn.onclick = async () => {
      const res = await apiRequest("/api/kernel/cpu-quotas", {
        method: "POST",
        body: JSON.stringify({ appId: q.appId, throttled: !q.throttled }),
      });
      if (res?.status) applyState(res.status);
      openApp("settings", true);
    };
    head.append(title, thBtn);

    const bar = el("div", "cpu-usage-bar");
    const fill = el("div", `cpu-usage-fill${q.throttled ? " throttled" : ""}`);
    fill.style.width = `${Math.max(4, Math.min(100, q.cpuCapPct))}%`;
    bar.appendChild(fill);

    const ctrl = el("div", "cpu-quota-controls");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "10";
    slider.max = "100";
    slider.step = "5";
    slider.value = String(q.cpuCapPct);
    const smallCap = el("span", "mono tabular", `${q.cpuCapPct}%`);
    smallCap.style.fontSize = "10px";
    smallCap.style.width = "32px";
    slider.oninput = () => {
      smallCap.textContent = `${slider.value}%`;
      fill.style.width = `${slider.value}%`;
    };
    slider.onchange = async () => {
      const res = await apiRequest("/api/kernel/cpu-quotas", {
        method: "POST",
        body: JSON.stringify({ appId: q.appId, cpuCapPct: Number(slider.value) }),
      });
      if (res?.status) applyState(res.status);
      openApp("settings", true);
    };

    const niceSel = document.createElement("select");
    [-5, -2, 0, 2, 5, 8, 12, 19].forEach((n) => {
      const opt = el("option", "", `nice ${n}`);
      opt.value = String(n);
      if (n === q.nice) opt.selected = true;
      niceSel.appendChild(opt);
    });
    niceSel.onchange = async () => {
      const res = await apiRequest("/api/kernel/cpu-quotas", {
        method: "POST",
        body: JSON.stringify({ appId: q.appId, nice: Number(niceSel.value) }),
      });
      if (res?.status) applyState(res.status);
      openApp("settings", true);
    };

    ctrl.append(slider, smallCap, niceSel);
    item.append(head, bar, ctrl);
    list.appendChild(item);
  });

  block.appendChild(list);
  container.appendChild(block);
}

// -------------------------------------------------------------
// Interactive Tor & I2P Circuit Graph with Onion Hop Telemetry
// -------------------------------------------------------------
function renderCircuitGraphSection(container) {
  const cg = osState.circuitGraph || { protocol: "tor", circuitId: "circ-init", uptime: "0m", streamBandwidth: { inKbps: 0, outKbps: 0 }, nodes: [] };
  const nodes = cg.nodes || [];
  if (selectedCircuitNodeIdx >= nodes.length) selectedCircuitNodeIdx = 0;

  const card = el("div", "circuit-graph-card");
  const protoBar = el("div", "circuit-proto-bar");
  const protoToggle = el("div", "circuit-proto-toggle");
  ["tor", "i2p"].forEach((proto) => {
    const active = cg.protocol === proto;
    const b = el("button", `cmd-chip${active ? " active" : ""}`, proto === "tor" ? "Tor v3" : "I2P Garlic");
    b.type = "button";
    if (active) {
      b.style.borderColor = "var(--accent)";
      b.style.color = "var(--accent)";
    }
    b.onclick = async () => {
      const res = await apiRequest("/api/net/circuit-protocol", {
        method: "POST",
        body: JSON.stringify({ protocol: proto }),
      });
      if (res?.status) applyState(res.status);
      selectedCircuitNodeIdx = 1;
      openApp("mixnet", true);
    };
    protoToggle.appendChild(b);
  });

  const rebuildBtn = el("button", "glass-widget-btn", "Rebuild Circuit");
  rebuildBtn.type = "button";
  rebuildBtn.onclick = async () => {
    rebuildBtn.disabled = true;
    rebuildBtn.textContent = "Rebuilding…";
    const res = await apiRequest("/api/net/circuit-rebuild", { method: "POST" });
    if (res?.status) applyState(res.status);
    openApp("mixnet", true);
  };
  protoBar.append(protoToggle, rebuildBtn);
  card.appendChild(protoBar);

  const metaLine = el("div", "kv-line mono", `${cg.circuitId} · up ${cg.uptime || "1m"} · ↓${cg.streamBandwidth?.inKbps || 0} / ↑${cg.streamBandwidth?.outKbps || 0} kbps`);
  metaLine.style.fontSize = "9.5px";
  card.appendChild(metaLine);

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 320 110");
  svg.setAttribute("class", "circuit-topo-svg");

  const pts = nodes.map((_, i) => {
    const x = nodes.length <= 1 ? 160 : 34 + (i / (nodes.length - 1)) * 252;
    const y = i % 2 === 0 ? 64 : 38;
    return { x, y };
  });

  for (let i = 0; i < pts.length - 1; i += 1) {
    const ln = document.createElementNS(svgNS, "line");
    ln.setAttribute("x1", String(pts[i].x));
    ln.setAttribute("y1", String(pts[i].y));
    ln.setAttribute("x2", String(pts[i + 1].x));
    ln.setAttribute("y2", String(pts[i + 1].y));
    ln.setAttribute("stroke", cg.protocol === "i2p" ? "#a855f7" : "#38bdf8");
    ln.setAttribute("stroke-width", "2.2");
    ln.setAttribute("class", "circuit-pulse-beam");
    svg.appendChild(ln);
  }

  nodes.forEach((node, idx) => {
    const isSel = idx === selectedCircuitNodeIdx;
    const g = document.createElementNS(svgNS, "g");
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", String(pts[idx].x));
    circle.setAttribute("cy", String(pts[idx].y));
    circle.setAttribute("r", isSel ? "11" : "8");
    circle.setAttribute("fill", idx === 0 ? "#10b981" : cg.protocol === "i2p" ? "#a855f7" : "#38bdf8");
    circle.setAttribute("stroke", isSel ? "#ffffff" : "rgba(255,255,255,0.45)");
    circle.setAttribute("stroke-width", isSel ? "2.5" : "1.2");
    circle.setAttribute("class", "circuit-node-dot");
    circle.style.transformOrigin = `${pts[idx].x}px ${pts[idx].y}px`;
    circle.onclick = () => {
      selectedCircuitNodeIdx = idx;
      openApp("mixnet", true);
    };
    g.appendChild(circle);

    const lbl = document.createElementNS(svgNS, "text");
    lbl.setAttribute("x", String(pts[idx].x));
    lbl.setAttribute("y", String(pts[idx].y + (idx % 2 === 0 ? 24 : -16)));
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("fill", "#e2e8f0");
    lbl.setAttribute("font-size", "9");
    lbl.textContent = node.role.split(" ")[0];
    g.appendChild(lbl);
    svg.appendChild(g);
  });
  card.appendChild(svg);

  const selNode = nodes[selectedCircuitNodeIdx];
  if (selNode) {
    const detail = el("div", "circuit-node-card");
    detail.append(
      el("strong", "", `${selNode.role}: ${selNode.nickname}`),
      el("span", "mono", `${selNode.ip} · ${selNode.latency || 0} ms · ${selNode.location}`),
      el("small", "muted-note", `Flags: ${(selNode.flags || []).join(", ")} · Digest: ${selNode.digest || "n/a"}`)
    );
    card.appendChild(detail);
  }

  container.appendChild(card);
}

// -------------------------------------------------------------
// Automated Hardware Vendor Blob Compatibility Checker (Inline)
// -------------------------------------------------------------
function renderVendorBlobChecker(container) {
  const vendorBlock = el("div", "section-block");
  vendorBlock.style.marginTop = "10px";
  vendorBlock.appendChild(el("div", "section-title", "OEM Vendor Blob Compatibility Checker"));
  vendorBlock.appendChild(el("p", "muted-note", "Diagnostic checklist against os-build/device/callidus_devices.json. Proprietary blobs must be extracted locally on a Linux build host."));

  const controls = el("div", "vendor-scan-controls");
  const targetSel = document.createElement("select");
  [
    ["shiba", "Google Pixel 8 (shiba)"],
    ["husky", "Google Pixel 8 Pro (husky)"],
    ["tokay", "Google Pixel 9 (tokay)"],
    ["FP5", "Fairphone 5 (FP5)"],
  ].forEach(([code, label]) => {
    const opt = el("option", "", label);
    opt.value = code;
    if (code === vendorCheckTarget) opt.selected = true;
    targetSel.appendChild(opt);
  });
  targetSel.onchange = () => {
    vendorCheckTarget = targetSel.value;
    lastVendorCheck = null;
    openApp("shield", true);
  };

  const runCheckBtn = el("button", "btn btn-secondary", vendorCheckLoading ? "Scanning…" : "Run Scan");
  runCheckBtn.type = "button";
  runCheckBtn.disabled = vendorCheckLoading;
  runCheckBtn.onclick = async () => {
    vendorCheckLoading = true;
    openApp("shield", true);
    try {
      const res = await apiRequest(`/api/platform/vendor-check?codename=${encodeURIComponent(vendorCheckTarget)}`);
      lastVendorCheck = res;
    } finally {
      vendorCheckLoading = false;
      openApp("shield", true);
    }
  };
  controls.append(targetSel, runCheckBtn);
  vendorBlock.appendChild(controls);

  if (lastVendorCheck && lastVendorCheck.codename === vendorCheckTarget) {
    const summary = el("div", "pq-result-box verified");
    summary.append(
      el("strong", "", `${lastVendorCheck.device} — ${lastVendorCheck.status}`),
      el("div", "mono", `${lastVendorCheck.soc} · ${lastVendorCheck.kernelBranch}`),
      el("div", "", `Tool: ${lastVendorCheck.extractionTool} · Scanned ${lastVendorCheck.scannedAt}`)
    );
    vendorBlock.appendChild(summary);

    const blobList = el("div", "vendor-blob-list");
    (lastVendorCheck.blobs || []).forEach((blob) => {
      const row = el("div", "vendor-blob-row");
      const meta = el("div", "vendor-blob-meta");
      meta.append(el("strong", "mono", blob.name), el("small", "", `${blob.vendor} · SHA-256 ${blob.sha256}`));
      const tagCls = /isolated|gated/i.test(blob.status) ? "isolated" : /fallback/i.test(blob.status) ? "fallback" : "";
      row.append(meta, el("span", `blob-status-tag${tagCls ? ` ${tagCls}` : ""}`, blob.status));
      blobList.appendChild(row);
    });
    vendorBlock.appendChild(blobList);

    const checksTitle = el("div", "section-title", "Kernel & Hardware Security Hooks");
    checksTitle.style.marginTop = "10px";
    vendorBlock.appendChild(checksTitle);
    const checkList = el("div", "vendor-blob-list");
    (lastVendorCheck.checks || []).forEach((chk) => {
      const row = el("div", "vendor-blob-row");
      const meta = el("div", "vendor-blob-meta");
      meta.append(el("strong", "", chk.check), el("small", "", chk.details));
      const tagCls = chk.result === "Fallback" || chk.result === "Warning" ? "warn" : "";
      row.append(meta, el("span", `blob-status-tag${tagCls ? ` ${tagCls}` : ""}`, chk.result));
      checkList.appendChild(row);
    });
    vendorBlock.appendChild(checkList);
  }

  container.appendChild(vendorBlock);
}

// -------------------------------------------------------------
// Hardware Sensors Telemetry (Magnetometer, Gyroscope, Lux)
// -------------------------------------------------------------
function renderHardwareSensorsApp(container) {
  const svgNS = "http://www.w3.org/2000/svg";
  const makeSvg = (tag, attrs = {}) => {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    return node;
  };

  if (sensorVizTimer) {
    clearInterval(sensorVizTimer);
    sensorVizTimer = null;
  }

  // Top Control Bar (Live/Pause + Scenario Chips + Calibrate)
  const ctrlCard = el("div", "section-block sensor-ctrl-card");
  const ctrlHead = el("div", "sensor-card-head");
  const streamBadge = el("span", `sensor-live-badge${sensorPaused ? " paused" : ""}`, sensorPaused ? "PAUSED" : "LIVE · 4 Hz");
  const pauseBtn = el("button", "glass-widget-btn", sensorPaused ? "Resume" : "Pause");
  pauseBtn.type = "button";
  pauseBtn.onclick = () => {
    sensorPaused = !sensorPaused;
    streamBadge.className = `sensor-live-badge${sensorPaused ? " paused" : ""}`;
    streamBadge.textContent = sensorPaused ? "PAUSED" : "LIVE · 4 Hz";
    pauseBtn.textContent = sensorPaused ? "Resume" : "Pause";
    container.classList.toggle("is-paused", sensorPaused);
  };
  container.classList.toggle("is-paused", sensorPaused);
  const calBtn = el("button", "glass-widget-btn", "Calibrate");
  calBtn.type = "button";
  const actGrp = el("div", "sensor-btn-group");
  actGrp.append(pauseBtn, calBtn);
  ctrlHead.append(streamBadge, actGrp);
  ctrlCard.appendChild(ctrlHead);

  const modeRow = el("div", "cmd-chips");
  modeRow.style.marginTop = "8px";
  const modeButtons = new Map();
  [
    ["stationary", "Stationary"],
    ["handheld", "Handheld"],
    ["moving", "In Motion"],
    ["magnet_near", "Near Magnet"],
  ].forEach(([modeId, modeLabel]) => {
    const b = el("button", "cmd-chip", modeLabel);
    b.type = "button";
    b.onclick = async () => {
      const res = await apiRequest("/api/sensors/mode", {
        method: "POST",
        body: JSON.stringify({ mode: modeId }),
      });
      if (res?.status) applyState(res.status);
      if (res?.telemetry) updateVisuals(res.telemetry);
    };
    modeButtons.set(modeId, b);
    modeRow.appendChild(b);
  });
  ctrlCard.appendChild(modeRow);
  const calMeta = el("small", "muted-note mono", "IIO HAL calibrated: Boot");
  calMeta.style.display = "block";
  calMeta.style.marginTop = "6px";
  ctrlCard.appendChild(calMeta);
  container.appendChild(ctrlCard);

  // Live Sensor Alert Banner (shown when magnetometer or ambient lux threshold fires)
  const alertBanner = el("div", "sensor-alert-banner");
  alertBanner.style.display = "none";
  const alertBannerText = el("div", "sensor-alert-banner-text");
  const alertBannerTitle = el("strong", "", "Sensor Threshold Alert");
  const alertBannerDetail = el("small", "mono", "");
  alertBannerText.append(alertBannerTitle, alertBannerDetail);
  const alertBannerActions = el("div", "sensor-btn-group");
  const viewShadeBtn = el("button", "glass-widget-btn", "Shade");
  viewShadeBtn.type = "button";
  viewShadeBtn.onclick = () => toggleShade(true);
  const dismissAlertBtn = el("button", "glass-widget-btn", "Dismiss");
  dismissAlertBtn.type = "button";
  dismissAlertBtn.onclick = () => {
    alertBanner.style.display = "none";
  };
  alertBannerActions.append(viewShadeBtn, dismissAlertBtn);
  alertBanner.append(alertBannerText, alertBannerActions);
  container.appendChild(alertBanner);

  // 1. Magnetometer (Compass Rose + 3-Axis Vector Bars)
  const magCard = el("div", "section-block sensor-viz-card");
  const magHead = el("div", "sensor-card-head");
  const magTitle = el("div", "section-title", "Magnetometer (3-Axis Compass)");
  magTitle.style.margin = "0";
  const magBadge = el("span", "sensor-pill ok", "Normal Field");
  magHead.append(magTitle, magBadge);
  magCard.appendChild(magHead);

  const magLayout = el("div", "sensor-mag-layout");
  const compassSvg = makeSvg("svg", { viewBox: "0 0 120 120", class: "sensor-compass-svg" });
  const magAuraRing = makeSvg("circle", { cx: 60, cy: 60, r: 55, fill: "none", stroke: "#38bdf8", "stroke-width": 1.4, opacity: "0.28", class: "compass-aura-ring" });
  compassSvg.appendChild(magAuraRing);
  compassSvg.appendChild(makeSvg("circle", { cx: 60, cy: 60, r: 52, fill: "rgba(15,23,42,0.55)", stroke: "rgba(148,163,184,0.3)", "stroke-width": 1.5 }));
  compassSvg.appendChild(makeSvg("circle", { cx: 60, cy: 60, r: 36, fill: "none", stroke: "rgba(148,163,184,0.18)", "stroke-dasharray": "3 3" }));
  [
    ["N", 60, 19, "#ef4444"],
    ["S", 60, 108, "#94a3b8"],
    ["E", 104, 63, "#94a3b8"],
    ["W", 16, 63, "#94a3b8"],
  ].forEach(([ch, x, y, fill]) => {
    const t = makeSvg("text", { x, y, "text-anchor": "middle", fill, "font-size": "10", "font-weight": "700" });
    t.textContent = ch;
    compassSvg.appendChild(t);
  });
  const needleGroup = makeSvg("g", { transform: "rotate(0 60 60)" });
  needleGroup.appendChild(makeSvg("polygon", { points: "60,24 54,60 66,60", fill: "#ef4444" }));
  needleGroup.appendChild(makeSvg("polygon", { points: "60,96 54,60 66,60", fill: "#38bdf8", opacity: "0.75" }));
  needleGroup.appendChild(makeSvg("circle", { cx: 60, cy: 60, r: 4, fill: "#f8fafc" }));
  compassSvg.appendChild(needleGroup);

  const magRight = el("div", "sensor-axis-stack");
  const magReadout = el("div", "sensor-big-metric mono tabular", "38° · 48.2 µT");
  const mkAxisBar = (axisLabel, color) => {
    const row = el("div", "sensor-axis-row");
    const lbl = el("span", "mono", axisLabel);
    lbl.style.color = color;
    const track = el("div", "sensor-axis-track");
    const fill = el("div", "sensor-axis-fill");
    fill.style.background = color;
    track.appendChild(fill);
    const val = el("span", "mono tabular sensor-axis-val", "0.0");
    row.append(lbl, track, val);
    return { row, fill, val };
  };
  const magX = mkAxisBar("X", "#38bdf8");
  const magY = mkAxisBar("Y", "#34d399");
  const magZ = mkAxisBar("Z", "#c084fc");
  magRight.append(magReadout, magX.row, magY.row, magZ.row);
  magLayout.append(compassSvg, magRight);
  magCard.appendChild(magLayout);
  container.appendChild(magCard);

  // 2. Gyroscope (Artificial Horizon + 3-Axis Scrolling Waveform)
  const gyroCard = el("div", "section-block sensor-viz-card");
  const gyroHead = el("div", "sensor-card-head");
  const gyroTitle = el("div", "section-title", "Gyroscope (Angular Velocity)");
  gyroTitle.style.margin = "0";
  const gyroGateBtn = el("button", "toggle-btn safe", "Allowed");
  gyroGateBtn.type = "button";
  gyroGateBtn.onclick = async () => {
    applyState(await apiRequest("/api/sensors/motion/toggle", { method: "POST" }));
    const fresh = await apiRequest("/api/sensors/telemetry");
    updateVisuals(fresh);
  };
  gyroHead.append(gyroTitle, gyroGateBtn);
  gyroCard.appendChild(gyroHead);

  const gyroLayout = el("div", "sensor-gyro-layout");
  const horizonSvg = makeSvg("svg", { viewBox: "0 0 110 110", class: "sensor-horizon-svg" });
  const clipId = "gyroHorizonClip";
  const defs = makeSvg("defs");
  const clip = makeSvg("clipPath", { id: clipId });
  clip.appendChild(makeSvg("circle", { cx: 55, cy: 55, r: 46 }));
  defs.appendChild(clip);
  horizonSvg.appendChild(defs);
  const horizonInner = makeSvg("g", { "clip-path": `url(#${clipId})` });
  const horizonTilt = makeSvg("g", { transform: "translate(0 0) rotate(0 55 55)" });
  horizonTilt.appendChild(makeSvg("rect", { x: -40, y: -40, width: 190, height: 95, fill: "rgba(56,189,248,0.22)" }));
  horizonTilt.appendChild(makeSvg("rect", { x: -40, y: 55, width: 190, height: 95, fill: "rgba(168,85,247,0.2)" }));
  horizonTilt.appendChild(makeSvg("line", { x1: -30, y1: 55, x2: 140, y2: 55, stroke: "#38bdf8", "stroke-width": 2 }));
  horizonTilt.appendChild(makeSvg("line", { x1: 35, y1: 39, x2: 75, y2: 39, stroke: "rgba(255,255,255,0.45)", "stroke-width": 1 }));
  horizonTilt.appendChild(makeSvg("line", { x1: 35, y1: 71, x2: 75, y2: 71, stroke: "rgba(255,255,255,0.45)", "stroke-width": 1 }));
  horizonInner.appendChild(horizonTilt);
  horizonSvg.appendChild(horizonInner);
  horizonSvg.appendChild(makeSvg("circle", { cx: 55, cy: 55, r: 46, fill: "none", stroke: "rgba(148,163,184,0.35)", "stroke-width": 1.6 }));
  horizonSvg.appendChild(makeSvg("line", { x1: 34, y1: 55, x2: 47, y2: 55, stroke: "#f8fafc", "stroke-width": 2 }));
  horizonSvg.appendChild(makeSvg("line", { x1: 63, y1: 55, x2: 76, y2: 55, stroke: "#f8fafc", "stroke-width": 2 }));
  horizonSvg.appendChild(makeSvg("circle", { cx: 55, cy: 55, r: 2.5, fill: "#fbbf24" }));

  const gyroStats = el("div", "sensor-axis-stack");
  const gyroAngles = el("div", "sensor-big-metric mono tabular", "P 0.0° · R 0.0°");
  const gyroSub = el("div", "sensor-sub-line mono", "X 0.00 · Y 0.00 · Z 0.00 rad/s");
  const gyroWaveSvg = makeSvg("svg", { viewBox: "0 0 180 54", class: "sensor-wave-svg" });
  const waveDefs = makeSvg("defs");
  const waveGlow = makeSvg("filter", { id: "sensorWaveGlow", x: "-10%", y: "-40%", width: "120%", height: "180%" });
  waveGlow.appendChild(makeSvg("feGaussianBlur", { stdDeviation: "1.6", result: "blur" }));
  const waveMerge = makeSvg("feMerge");
  waveMerge.append(makeSvg("feMergeNode", { in: "blur" }), makeSvg("feMergeNode", { in: "SourceGraphic" }));
  waveGlow.appendChild(waveMerge);
  const waveXGrad = makeSvg("linearGradient", { id: "gyroWaveXGrad", x1: "0", y1: "0", x2: "0", y2: "1" });
  waveXGrad.append(
    makeSvg("stop", { offset: "0%", "stop-color": "#38bdf8", "stop-opacity": "0.24" }),
    makeSvg("stop", { offset: "100%", "stop-color": "#38bdf8", "stop-opacity": "0.01" })
  );
  waveDefs.append(waveGlow, waveXGrad);
  gyroWaveSvg.appendChild(waveDefs);
  gyroWaveSvg.appendChild(makeSvg("line", { x1: 0, y1: 27, x2: 180, y2: 27, stroke: "rgba(148,163,184,0.2)", "stroke-dasharray": "3 3" }));
  const waveXArea = makeSvg("path", { d: "", fill: "url(#gyroWaveXGrad)" });
  const waveX = makeSvg("path", { d: "", fill: "none", stroke: "#38bdf8", "stroke-width": 1.9, "stroke-linecap": "round", "stroke-linejoin": "round", filter: "url(#sensorWaveGlow)" });
  const waveY = makeSvg("path", { d: "", fill: "none", stroke: "#34d399", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round", filter: "url(#sensorWaveGlow)" });
  const waveZ = makeSvg("path", { d: "", fill: "none", stroke: "#c084fc", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round", filter: "url(#sensorWaveGlow)" });
  const gyroPulseRing = makeSvg("circle", { cx: 175, cy: 27, r: 4.5, fill: "none", stroke: "#38bdf8", "stroke-width": 1.4, class: "telemetry-pulse-ring", opacity: "0" });
  const gyroDotX = makeSvg("circle", { cx: 175, cy: 27, r: 2.6, fill: "#e0f2fe", stroke: "#38bdf8", "stroke-width": 1.4, class: "telemetry-pulse-dot", opacity: "0" });
  const gyroDotY = makeSvg("circle", { cx: 175, cy: 27, r: 2.2, fill: "#34d399", class: "telemetry-pulse-dot", opacity: "0" });
  const gyroDotZ = makeSvg("circle", { cx: 175, cy: 27, r: 2.2, fill: "#c084fc", class: "telemetry-pulse-dot", opacity: "0" });
  gyroWaveSvg.append(waveXArea, waveX, waveY, waveZ, gyroPulseRing, gyroDotX, gyroDotY, gyroDotZ);
  gyroStats.append(gyroAngles, gyroSub, gyroWaveSvg);
  gyroLayout.append(horizonSvg, gyroStats);
  gyroCard.appendChild(gyroLayout);
  const gyroNotice = el("small", "muted-note", "Hardware kill-switch cuts Motion/Gyro to zero for app isolation.");
  gyroNotice.style.display = "block";
  gyroNotice.style.marginTop = "6px";
  gyroCard.appendChild(gyroNotice);
  container.appendChild(gyroCard);

  // 3. Ambient Light Intensity (Semicircular Lux Arc + History + Slider)
  const luxCard = el("div", "section-block sensor-viz-card");
  const luxHead = el("div", "sensor-card-head");
  const luxTitle = el("div", "section-title", "Ambient Light Intensity (ALS)");
  luxTitle.style.margin = "0";
  const luxZoneTag = el("span", "sensor-pill ok", "Office / Indoor");
  luxHead.append(luxTitle, luxZoneTag);
  luxCard.appendChild(luxHead);

  const luxLayout = el("div", "sensor-lux-layout");
  const luxArcSvg = makeSvg("svg", { viewBox: "0 0 180 96", class: "sensor-lux-svg" });
  const luxArcDefs = makeSvg("defs");
  const luxArcGlow = makeSvg("filter", { id: "luxArcGlow", x: "-25%", y: "-25%", width: "150%", height: "150%" });
  luxArcGlow.appendChild(makeSvg("feGaussianBlur", { stdDeviation: "2.4", result: "blur" }));
  const luxArcMerge = makeSvg("feMerge");
  luxArcMerge.append(makeSvg("feMergeNode", { in: "blur" }), makeSvg("feMergeNode", { in: "SourceGraphic" }));
  luxArcGlow.appendChild(luxArcMerge);
  luxArcDefs.appendChild(luxArcGlow);
  luxArcSvg.appendChild(luxArcDefs);
  luxArcSvg.appendChild(makeSvg("path", { d: "M 18 82 A 72 72 0 0 1 162 82", fill: "none", stroke: "rgba(148,163,184,0.2)", "stroke-width": 12, "stroke-linecap": "round" }));
  const luxArcFill = makeSvg("path", { d: "M 18 82 A 72 72 0 0 1 162 82", fill: "none", stroke: "#fbbf24", "stroke-width": 12, "stroke-linecap": "round", "stroke-dasharray": "226", "stroke-dashoffset": "120", filter: "url(#luxArcGlow)", style: "transition: stroke-dashoffset 0.35s cubic-bezier(0.22,1,0.36,1), stroke 0.35s ease;" });
  luxArcSvg.appendChild(luxArcFill);
  const luxArcVal = makeSvg("text", { x: 90, y: 68, "text-anchor": "middle", fill: "#f8fafc", "font-size": "22", "font-weight": "700" });
  luxArcVal.textContent = "340";
  const luxArcUnit = makeSvg("text", { x: 90, y: 84, "text-anchor": "middle", fill: "#94a3b8", "font-size": "10", "font-weight": "600" });
  luxArcUnit.textContent = "lux · 3800K";
  luxArcSvg.append(luxArcVal, luxArcUnit);

  const luxMeta = el("div", "sensor-lux-meta");
  const luxBrightLine = el("div", "kv-line mono", "Auto-Brightness: 72%");
  const luxHistSvg = makeSvg("svg", { viewBox: "0 0 160 44", class: "sensor-wave-svg" });
  const luxHistDefs = makeSvg("defs");
  const luxHistGrad = makeSvg("linearGradient", { id: "luxHistGrad", x1: "0", y1: "0", x2: "0", y2: "1" });
  const luxStopTop = makeSvg("stop", { offset: "0%", "stop-color": "#fbbf24", "stop-opacity": "0.34" });
  const luxStopBot = makeSvg("stop", { offset: "100%", "stop-color": "#fbbf24", "stop-opacity": "0.02" });
  luxHistGrad.append(luxStopTop, luxStopBot);
  const luxHistGlow = makeSvg("filter", { id: "luxHistGlow", x: "-10%", y: "-40%", width: "120%", height: "180%" });
  luxHistGlow.appendChild(makeSvg("feGaussianBlur", { stdDeviation: "1.6", result: "blur" }));
  const luxHistMerge = makeSvg("feMerge");
  luxHistMerge.append(makeSvg("feMergeNode", { in: "blur" }), makeSvg("feMergeNode", { in: "SourceGraphic" }));
  luxHistGlow.appendChild(luxHistMerge);
  luxHistDefs.append(luxHistGrad, luxHistGlow);
  luxHistSvg.appendChild(luxHistDefs);
  const luxHistArea = makeSvg("path", { d: "", fill: "url(#luxHistGrad)" });
  const luxThreshLine = makeSvg("line", { x1: 0, y1: 12, x2: 160, y2: 12, stroke: "rgba(239,68,68,0.65)", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: "0" });
  const luxHistLine = makeSvg("path", { d: "", fill: "none", stroke: "#fbbf24", "stroke-width": 1.9, "stroke-linecap": "round", "stroke-linejoin": "round", filter: "url(#luxHistGlow)" });
  const luxPulseRing = makeSvg("circle", { cx: 155, cy: 22, r: 4.5, fill: "none", stroke: "#fbbf24", "stroke-width": 1.4, class: "telemetry-pulse-ring", opacity: "0" });
  const luxPulseDot = makeSvg("circle", { cx: 155, cy: 22, r: 2.6, fill: "#fef3c7", stroke: "#fbbf24", "stroke-width": 1.4, class: "telemetry-pulse-dot", opacity: "0" });
  luxHistSvg.append(luxHistArea, luxThreshLine, luxHistLine, luxPulseRing, luxPulseDot);
  luxMeta.append(luxBrightLine, luxHistSvg);
  luxLayout.append(luxArcSvg, luxMeta);
  luxCard.appendChild(luxLayout);

  const luxSliderWrap = el("div", "cpu-control-row");
  luxSliderWrap.style.marginTop = "8px";
  const luxLabelRow = el("div", "slider-label-row");
  const luxLabelVal = el("span", "mono tabular", "Auto");
  const luxResetBtn = el("button", "glass-widget-cycle", "Reset Auto");
  luxResetBtn.type = "button";
  luxLabelRow.append(el("small", "", "Simulate Ambient Light Override"), luxLabelVal, luxResetBtn);
  const luxSlider = document.createElement("input");
  luxSlider.type = "range";
  luxSlider.min = "1";
  luxSlider.max = "6000";
  luxSlider.value = "420";
  luxSlider.oninput = () => {
    luxLabelVal.textContent = `${luxSlider.value} lux`;
  };
  luxSlider.onchange = async () => {
    const res = await apiRequest("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ luxOverride: Number(luxSlider.value) }),
    });
    if (res?.telemetry) updateVisuals(res.telemetry);
  };
  luxResetBtn.onclick = async () => {
    const res = await apiRequest("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ luxOverride: null }),
    });
    luxLabelVal.textContent = "Auto";
    if (res?.telemetry) updateVisuals(res.telemetry);
  };
  luxSliderWrap.append(luxLabelRow, luxSlider);
  luxCard.appendChild(luxSliderWrap);
  container.appendChild(luxCard);

  // 3b. Custom Sensor Alert Thresholds (Magnetometer + Ambient Lux Spikes)
  const alertCard = el("div", "section-block sensor-viz-card");
  const alertHead = el("div", "sensor-card-head");
  const alertTitle = el("div", "section-title", "Custom Alert Thresholds");
  alertTitle.style.margin = "0";
  const alertEnableBtn = el("button", "toggle-btn safe", "Alerts On");
  alertEnableBtn.type = "button";
  alertHead.append(alertTitle, alertEnableBtn);
  alertCard.appendChild(alertHead);
  alertCard.appendChild(
    el("small", "muted-note", "Triggers a notification shade alert & audit event on unexpected spikes.")
  );

  let alertCfg = { enabled: true, magThresholdUt: 78, luxThresholdLx: 2500, cooldownSec: 12 };
  let alertControlsDirty = false;

  const mkThresholdSlider = (label, min, max, step, val, unit) => {
    const wrap = el("div", "cpu-control-row");
    wrap.style.marginTop = "6px";
    const row = el("div", "slider-label-row");
    const valEl = el("span", "mono tabular", `${val} ${unit}`);
    row.append(el("small", "", label), valEl);
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(val);
    input.oninput = () => {
      alertControlsDirty = true;
      valEl.textContent = `${input.value} ${unit}`;
    };
    wrap.append(row, input);
    return { wrap, input, valEl };
  };

  const magThreshCtrl = mkThresholdSlider("Magnetometer Interference Limit", 50, 250, 2, alertCfg.magThresholdUt, "µT");
  const luxThreshCtrl = mkThresholdSlider("Ambient Light Spike Limit", 100, 10000, 50, alertCfg.luxThresholdLx, "lux");
  const coolCtrl = mkThresholdSlider("Alert Cooldown", 5, 120, 5, alertCfg.cooldownSec, "s");
  alertCard.append(magThreshCtrl.wrap, luxThreshCtrl.wrap, coolCtrl.wrap);

  const alertBtnRow = el("div", "sensor-alert-actions");
  const saveThreshBtn = el("button", "btn btn-primary", "Save Thresholds");
  saveThreshBtn.type = "button";
  const resetThreshBtn = el("button", "glass-widget-btn", "Defaults");
  resetThreshBtn.type = "button";
  const clearAlertsBtn = el("button", "glass-widget-btn", "Clear Log");
  clearAlertsBtn.type = "button";
  const alertSaveStatus = el("small", "muted-note mono", "");
  alertBtnRow.append(saveThreshBtn, resetThreshBtn, clearAlertsBtn, alertSaveStatus);
  alertCard.appendChild(alertBtnRow);

  const alertLogWrap = el("div", "sensor-alert-log");
  alertCard.appendChild(alertLogWrap);

  const renderAlertLog = (items) => {
    clearNode(alertLogWrap);
    if (!Array.isArray(items) || items.length === 0) {
      alertLogWrap.appendChild(el("small", "muted-note", "No threshold alerts triggered yet."));
      return;
    }
    items.slice(0, 5).forEach((entry) => {
      const row = el("div", "sensor-alert-log-row");
      const tag = el("span", `sensor-pill ${entry.type === "magnetometer" ? "warn" : "ok"}`, entry.type === "magnetometer" ? "MAG" : "LUX");
      const msg = el("span", "sensor-alert-log-msg", entry.title);
      const ts = el("small", "mono muted-note", entry.time || "");
      row.append(tag, msg, ts);
      alertLogWrap.appendChild(row);
    });
  };

  const syncAlertControls = (cfg, force = false) => {
    if (!cfg) return;
    alertCfg = { ...alertCfg, ...cfg };
    alertEnableBtn.textContent = alertCfg.enabled ? "Alerts On" : "Muted";
    alertEnableBtn.className = `toggle-btn ${alertCfg.enabled ? "safe" : "warn"}`;
    if (force || !alertControlsDirty) {
      magThreshCtrl.input.value = String(alertCfg.magThresholdUt);
      magThreshCtrl.valEl.textContent = `${alertCfg.magThresholdUt} µT`;
      luxThreshCtrl.input.value = String(alertCfg.luxThresholdLx);
      luxThreshCtrl.valEl.textContent = `${alertCfg.luxThresholdLx} lux`;
      coolCtrl.input.value = String(alertCfg.cooldownSec);
      coolCtrl.valEl.textContent = `${alertCfg.cooldownSec} s`;
      alertControlsDirty = false;
    }
  };

  const saveAlertConfig = async (patch) => {
    saveThreshBtn.disabled = true;
    alertSaveStatus.textContent = "Saving…";
    try {
      const res = await apiRequest("/api/sensors/alerts", {
        method: "POST",
        body: JSON.stringify(patch),
      });
      syncAlertControls(res.config, true);
      renderAlertLog(res.recentAlerts || []);
      if (res.status) applyState(res.status);
      if (res.telemetry) updateVisuals(res.telemetry);
      alertSaveStatus.textContent = "Saved";
      setTimeout(() => {
        if (alertSaveStatus.textContent === "Saved") alertSaveStatus.textContent = "";
      }, 1800);
    } catch (err) {
      alertSaveStatus.textContent = err.message || "Error";
    } finally {
      saveThreshBtn.disabled = false;
    }
  };

  alertEnableBtn.onclick = () => saveAlertConfig({ enabled: !alertCfg.enabled });
  saveThreshBtn.onclick = () =>
    saveAlertConfig({
      magThresholdUt: Number(magThreshCtrl.input.value),
      luxThresholdLx: Number(luxThreshCtrl.input.value),
      cooldownSec: Number(coolCtrl.input.value),
    });
  resetThreshBtn.onclick = () =>
    saveAlertConfig({ enabled: true, magThresholdUt: 78, luxThresholdLx: 2500, cooldownSec: 12 });
  clearAlertsBtn.onclick = async () => {
    const res = await apiRequest("/api/sensors/alerts/clear", { method: "POST" });
    renderAlertLog(res.recentAlerts || []);
    alertBanner.style.display = "none";
    if (res.status) applyState(res.status);
  };

  apiRequest("/api/sensors/alerts")
    .then((res) => {
      syncAlertControls(res.config, true);
      renderAlertLog(res.recentAlerts || []);
    })
    .catch(() => {});

  container.appendChild(alertCard);

  // 4. Privacy & Anti-Fingerprinting Sensor Hardening
  const privCard = el("div", "section-block");
  const noiseBtn = makeToggleRow(
    "Sensor Noise Injection",
    "Masks factory accelerometer/compass bias from trackers",
    Boolean(osState.antiFingerprint?.sensorNoise),
    "Protected",
    "Raw Bias",
    true,
    async () => {
      applyState(await apiRequest("/api/fingerprint/sensorNoise/toggle", { method: "POST" }));
      openApp("sensors", true);
    }
  );
  privCard.appendChild(noiseBtn);
  container.appendChild(privCard);

  // Automated Pre-ROM Sensor Accuracy Test Suite
  const suiteCard = el("div", "section-block");
  const suiteHeader = el("div", "row");
  const suiteTitleCol = el("div", "row-label");
  suiteTitleCol.append(
    el("span", "", "Pre-ROM Accuracy Suite"),
    el("small", "", "Verifies magnetometer, gyroscope & ambient light bounds")
  );
  const runSuiteBtn = el("button", "btn btn-primary", "Run Tests");
  runSuiteBtn.type = "button";
  suiteHeader.append(suiteTitleCol, runSuiteBtn);
  suiteCard.appendChild(suiteHeader);

  const suiteOut = el("div", "");
  suiteOut.style.marginTop = "8px";
  suiteOut.style.display = "flex";
  suiteOut.style.flexDirection = "column";
  suiteOut.style.gap = "6px";
  suiteOut.appendChild(el("p", "muted-note", "Click Run Tests to validate accuracy before ROM compilation."));
  suiteCard.appendChild(suiteOut);

  const renderSuiteReport = (report) => {
    clearNode(suiteOut);
    if (!report) {
      suiteOut.appendChild(el("p", "muted-note", "No sensor verification report yet."));
      return;
    }
    const summary = el(
      "div",
      "muted-note",
      `${report.passed ? "PASS" : "FAIL"} · ${report.totalChecks - report.failedChecks}/${report.totalChecks} checks passed · ${report.durationMs}ms · ${report.ranAt}`
    );
    summary.style.fontWeight = "700";
    summary.style.color = report.passed ? "#34d399" : "#f87171";
    suiteOut.appendChild(summary);

    Object.entries(report.sensors || {}).forEach(([sensor, counts]) => {
      const ok = counts.failed === 0;
      const line = el("div", "muted-note", `${ok ? "✓" : "✗"} ${sensor}: ${counts.passed} passed, ${counts.failed} failed`);
      line.style.color = ok ? "#cbd5e1" : "#fca5a5";
      suiteOut.appendChild(line);
    });
    (report.checks || []).forEach((c) => {
      const row = el("div", "muted-note", `${c.passed ? "·" : "!"} ${c.name} — ${c.detail}`);
      row.style.fontSize = "11px";
      row.style.color = c.passed ? "#94a3b8" : "#f87171";
      suiteOut.appendChild(row);
    });
  };

  runSuiteBtn.onclick = async () => {
    runSuiteBtn.disabled = true;
    runSuiteBtn.textContent = "Testing…";
    try {
      const report = await apiRequest("/api/sensors/verify", { method: "POST" });
      renderSuiteReport(report);
    } catch (err) {
      clearNode(suiteOut);
      suiteOut.appendChild(el("p", "muted-note", err.message || "Sensor verification failed"));
    } finally {
      runSuiteBtn.disabled = false;
      runSuiteBtn.textContent = "Run Tests";
    }
  };
  apiRequest("/api/sensors/verify/latest")
    .then((res) => {
      if (res?.ran && res.report) renderSuiteReport(res.report);
    })
    .catch(() => {});
  container.appendChild(suiteCard);

  calBtn.onclick = async () => {
    calBtn.disabled = true;
    calBtn.textContent = "Calibrating…";
    const res = await apiRequest("/api/sensors/calibrate", { method: "POST" });
    if (res?.status) applyState(res.status);
    if (res?.telemetry) updateVisuals(res.telemetry);
    calBtn.disabled = false;
    calBtn.textContent = "Calibrate";
  };

  function updateVisuals(sample) {
    if (!sample) return;
    lastSensorSample = sample;

    modeButtons.forEach((btn, id) => {
      const active = sample.mode === id;
      btn.classList.toggle("active", active);
      btn.style.borderColor = active ? "var(--accent)" : "";
      btn.style.color = active ? "var(--accent)" : "";
    });
    calMeta.textContent = `Calibrated: ${sample.calibratedAt} · Bias: ${sample.calibration?.gyroBiasMs ?? 0.012} rad/s · ${sample.noiseInjection ? "Noise Active" : "Raw Stream"}`;

    // Magnetometer
    const mag = sample.magnetometer;
    const magLimit = sample.alerts?.config?.magThresholdUt ?? mag.thresholdUt ?? 78;
    needleGroup.setAttribute("transform", `rotate(${mag.headingDeg} 60 60)`);
    magReadout.textContent = `${mag.headingDeg}° · ${mag.magnitude.toFixed(1)} µT`;
    magBadge.textContent = mag.interference ? `Interference (> ${magLimit} µT)` : `Normal (≤ ${magLimit} µT)`;
    magBadge.className = `sensor-pill ${mag.interference ? "warn" : "ok"}`;
    magAuraRing.setAttribute("stroke", mag.interference ? "#ef4444" : "#38bdf8");
    magAuraRing.setAttribute("class", `compass-aura-ring${mag.interference ? " compass-interference-pulse" : ""}`);
    const pct = (v) => `${Math.max(4, Math.min(100, (Math.abs(v) / 110) * 100))}%`;
    magX.fill.style.width = pct(mag.x);
    magY.fill.style.width = pct(mag.y);
    magZ.fill.style.width = pct(mag.z);
    magX.val.textContent = mag.x.toFixed(1);
    magY.val.textContent = mag.y.toFixed(1);
    magZ.val.textContent = mag.z.toFixed(1);

    // Gyroscope
    const gyro = sample.gyroscope;
    gyroGateBtn.textContent = gyro.gated ? "Cut Off (Safe)" : "Allowed";
    gyroGateBtn.className = `toggle-btn ${gyro.gated ? "safe" : "warn"}`;
    gyroNotice.textContent = gyro.gated
      ? "Motion/Gyro kill-switch is ON — values are zeroed to block gait & tap inference."
      : "Motion/Gyro is live — toggle above to sever sensor access.";
    const clampedPitch = Math.max(-28, Math.min(28, gyro.pitchDeg));
    horizonTilt.setAttribute("transform", `translate(0 ${clampedPitch * 0.9}) rotate(${gyro.rollDeg} 55 55)`);
    gyroAngles.textContent = `P ${gyro.pitchDeg.toFixed(1)}° · R ${gyro.rollDeg.toFixed(1)}°`;
    gyroSub.textContent = `X ${gyro.x.toFixed(2)} · Y ${gyro.y.toFixed(2)} · Z ${gyro.z.toFixed(2)} rad/s`;

    gyroHistory = [...gyroHistory.slice(-27), { x: gyro.x, y: gyro.y, z: gyro.z }];
    const mapWavePts = (key) =>
      gyroHistory.map((pt, i) => {
        const x = (i / Math.max(1, gyroHistory.length - 1)) * 166 + 5;
        const y = 27 - Math.max(-1.6, Math.min(1.6, pt[key])) * 13.5;
        return [x, y];
      });
    const ptsX = mapWavePts("x");
    const ptsY = mapWavePts("y");
    const ptsZ = mapWavePts("z");
    waveX.setAttribute("d", buildSmoothSplinePath(ptsX, 0.21, [5, 49]));
    waveXArea.setAttribute("d", buildSmoothAreaPath(ptsX, 27, 0.21, [5, 49]));
    waveY.setAttribute("d", buildSmoothSplinePath(ptsY, 0.21, [5, 49]));
    waveZ.setAttribute("d", buildSmoothSplinePath(ptsZ, 0.21, [5, 49]));
    if (ptsX.length > 0) {
      const [lx, ly] = ptsX[ptsX.length - 1];
      gyroPulseRing.setAttribute("cx", lx.toFixed(1));
      gyroPulseRing.setAttribute("cy", ly.toFixed(1));
      gyroPulseRing.setAttribute("opacity", gyro.gated ? "0" : "0.85");
      gyroDotX.setAttribute("cx", lx.toFixed(1));
      gyroDotX.setAttribute("cy", ly.toFixed(1));
      gyroDotX.setAttribute("opacity", "1");
      const [yx, yy] = ptsY[ptsY.length - 1];
      gyroDotY.setAttribute("cx", yx.toFixed(1));
      gyroDotY.setAttribute("cy", yy.toFixed(1));
      gyroDotY.setAttribute("opacity", "1");
      const [zx, zy] = ptsZ[ptsZ.length - 1];
      gyroDotZ.setAttribute("cx", zx.toFixed(1));
      gyroDotZ.setAttribute("cy", zy.toFixed(1));
      gyroDotZ.setAttribute("opacity", "1");
    }

    // Ambient Light
    const als = sample.ambientLight;
    const luxLimit = sample.alerts?.config?.luxThresholdLx ?? als.thresholdLx ?? 2500;
    const isLuxSpike = als.lux > luxLimit;
    luxZoneTag.textContent = isLuxSpike ? `${als.zone} · SPIKE` : als.zone;
    luxZoneTag.className = `sensor-pill ${isLuxSpike || als.lux > 3000 ? "warn" : "ok"}`;
    luxArcVal.textContent = String(als.lux);
    luxArcUnit.textContent = `lux · ${als.colorTempK}K`;
    const arcNorm = Math.max(0.03, Math.min(1, Math.log10(als.lux + 1) / Math.log10(6001)));
    luxArcFill.setAttribute("stroke-dashoffset", String(Math.round(226 * (1 - arcNorm))));
    const arcColor = isLuxSpike ? "#ef4444" : als.lux < 80 ? "#6366f1" : als.lux < 600 ? "#fbbf24" : als.lux < 2500 ? "#f59e0b" : "#38bdf8";
    luxArcFill.setAttribute("stroke", arcColor);
    luxStopTop.setAttribute("stop-color", arcColor);
    luxStopBot.setAttribute("stop-color", arcColor);
    luxHistLine.setAttribute("stroke", arcColor);
    luxPulseRing.setAttribute("stroke", arcColor);
    luxPulseDot.setAttribute("stroke", arcColor);
    luxBrightLine.textContent = `Auto-Brightness: ${als.autoBrightnessPct}% · Limit: ${luxLimit} lux`;
    if (sample.luxOverride !== null) {
      luxLabelVal.textContent = `${sample.luxOverride} lux`;
    } else {
      luxLabelVal.textContent = "Auto";
    }

    luxHistory = [...luxHistory.slice(-23), als.lux];
    const maxLux = Math.max(100, ...luxHistory, isLuxSpike ? luxLimit * 1.15 : 0);
    const lPts = luxHistory.map((v, i) => {
      const x = (i / Math.max(1, luxHistory.length - 1)) * 146 + 5;
      const y = 38 - (v / maxLux) * 30;
      return [x, y];
    });
    if (luxLimit <= maxLux) {
      const ty = Math.max(5, Math.min(39, 38 - (luxLimit / maxLux) * 30));
      luxThreshLine.setAttribute("y1", ty.toFixed(1));
      luxThreshLine.setAttribute("y2", ty.toFixed(1));
      luxThreshLine.setAttribute("opacity", "0.85");
    } else {
      luxThreshLine.setAttribute("opacity", "0");
    }
    luxHistLine.setAttribute("d", buildSmoothSplinePath(lPts, 0.21, [6, 38]));
    if (lPts.length > 0) {
      luxHistArea.setAttribute("d", buildSmoothAreaPath(lPts, 42, 0.21, [6, 38]));
      const [lx, ly] = lPts[lPts.length - 1];
      luxPulseRing.setAttribute("cx", lx.toFixed(1));
      luxPulseRing.setAttribute("cy", ly.toFixed(1));
      luxPulseRing.setAttribute("opacity", "0.85");
      luxPulseDot.setAttribute("cx", lx.toFixed(1));
      luxPulseDot.setAttribute("cy", ly.toFixed(1));
      luxPulseDot.setAttribute("opacity", "1");
    }

    // Sync custom alert thresholds, recent log & live banner
    if (sample.alerts) {
      syncAlertControls(sample.alerts.config, false);
      renderAlertLog(sample.alerts.recent || []);
      const triggered = sample.alerts.triggered || [];
      if (triggered.length > 0) {
        const latest = triggered[0];
        alertBannerTitle.textContent =
          latest.type === "magnetometer" ? "Magnetometer Interference Alert" : "Ambient Light Spike Alert";
        alertBannerDetail.textContent = latest.title;
        alertBanner.style.display = "flex";
        apiRequest("/api/status").then(applyState).catch(() => {});
      }
    }
  }

  async function pollTelemetry() {
    if (activeAppId !== "sensors") {
      if (sensorVizTimer) {
        clearInterval(sensorVizTimer);
        sensorVizTimer = null;
      }
      return;
    }
    if (sensorPaused) return;
    try {
      const sample = await apiRequest("/api/sensors/telemetry");
      updateVisuals(sample);
    } catch {
      // Ignore transient poll errors
    }
  }

  if (lastSensorSample) updateVisuals(lastSensorSample);
  pollTelemetry();
  sensorVizTimer = setInterval(pollTelemetry, 320);
}

// -------------------------------------------------------------
// Fastboot & A/B Partition Slot Manager (Interactive Simulator)
// -------------------------------------------------------------
function renderFastbootManager(container, rerender) {
  const fb = osState.fastboot || { activeSlot: "a", unlocked: true, slots: { a: {}, b: {} }, flashingLog: [] };
  const activeSlot = (fb.activeSlot || "a").toLowerCase();
  const nextSlot = activeSlot === "a" ? "b" : "a";
  const slotParts = (fb.slots && fb.slots[activeSlot]) || {};

  const banner = el("div", "fastboot-banner");
  const headRow = el("div", "sensor-card-head");
  const titleWrap = el("div", "");
  titleWrap.append(
    el("strong", "", `Active Boot Slot: Slot ${activeSlot.toUpperCase()}`),
    el("div", "muted-note", `${fb.device || "ARM64 Target"} · ${fb.unlocked ? "Unlocked (AVB Custom Key)" : "Locked (Enforcing)"}`)
  );
  const swapBtn = el("button", "btn btn-primary", `Swap to Slot ${nextSlot.toUpperCase()}`);
  swapBtn.type = "button";
  swapBtn.onclick = async () => {
    swapBtn.disabled = true;
    const res = await apiRequest("/api/fastboot/set-active", {
      method: "POST",
      body: JSON.stringify({ slot: nextSlot }),
    });
    if (res?.status) applyState(res.status);
    rerender();
  };
  headRow.append(titleWrap, swapBtn);
  banner.appendChild(headRow);

  const note = el("p", "muted-note", `Bootloader ${fb.bootloaderVersion || "avb-2.0"} · Interactive fastbootd simulation. For physical device flashing, use os-build/scripts/04_sign_and_flash.sh on Linux.`);
  note.style.margin = "4px 0 0 0";
  banner.appendChild(note);
  container.appendChild(banner);

  const partBlock = el("div", "section-block");
  partBlock.appendChild(el("div", "section-title", `Slot ${activeSlot.toUpperCase()} Partitions & AVB Flashing`));
  const partEntries = Object.entries(slotParts);
  partEntries.forEach(([partKey, info]) => {
    const row = el("div", "vendor-blob-row");
    row.style.marginBottom = "6px";
    const meta = el("div", "vendor-blob-meta");
    meta.append(
      el("strong", "mono", info.name || `${partKey}_${activeSlot}`),
      el("small", "", `${info.size || "—"} · ${info.version || info.key || "verified"} · ${info.hash || ""}`)
    );
    const actWrap = el("div", "sensor-btn-group");
    if (info.verified) {
      actWrap.appendChild(el("span", "blob-status-tag", "AVB OK"));
    }
    const fBtn = el("button", "glass-widget-btn", "Flash");
    fBtn.type = "button";
    fBtn.onclick = async () => {
      fBtn.disabled = true;
      fBtn.textContent = "Flashing…";
      const res = await apiRequest("/api/fastboot/flash", {
        method: "POST",
        body: JSON.stringify({ partition: partKey, slot: activeSlot }),
      });
      if (res?.status) applyState(res.status);
      rerender();
    };
    actWrap.appendChild(fBtn);
    row.append(meta, actWrap);
    partBlock.appendChild(row);
  });

  const eraseBtn = el("button", "btn btn-secondary btn-block", "Erase cache Partition");
  eraseBtn.type = "button";
  eraseBtn.style.marginTop = "6px";
  eraseBtn.onclick = async () => {
    const res = await apiRequest("/api/fastboot/erase", {
      method: "POST",
      body: JSON.stringify({ partition: "cache" }),
    });
    if (res?.status) applyState(res.status);
    rerender();
  };
  partBlock.appendChild(eraseBtn);
  container.appendChild(partBlock);

  const logBlock = el("div", "section-block");
  logBlock.appendChild(el("div", "section-title", "fastbootd Console Log"));
  const logs = (fb.flashingLog || []).slice(-10);
  const pre = el("pre", "diff-box mono", logs.length ? logs.join("\n") : "[fastbootd] waiting for command…");
  pre.style.fontSize = "9.5px";
  pre.style.maxHeight = "150px";
  pre.style.overflow = "auto";
  pre.style.whiteSpace = "pre-wrap";
  logBlock.appendChild(pre);
  container.appendChild(logBlock);
}

// -------------------------------------------------------------
// 24-Hour Permission & Sensor Access Audit Timeline
// -------------------------------------------------------------
function renderAuditTimelineSection(container) {
  const wrapper = el("div", "section-block audit-timeline-card");
  container.appendChild(wrapper);

  const load = async () => {
    try {
      const data = await apiRequest(`/api/permissions/audit-timeline?filter=${encodeURIComponent(auditTimelineFilter)}`);
      clearNode(wrapper);

      const head = el("div", "sensor-card-head");
      const title = el("div", "section-title", "24h Access Audit Timeline");
      title.style.margin = "0";
      const kpi = el("span", "sensor-pill ok", `${data.totals.blocked} blocked · ${data.totals.allowed} allowed`);
      head.append(title, kpi);
      wrapper.appendChild(head);

      const filterBar = el("div", "cmd-chips");
      filterBar.style.margin = "8px 0";
      [
        ["all", "All"],
        ["camera", "Camera"],
        ["mic", "Mic"],
        ["location", "Location"],
        ["motion", "Motion"],
        ["net", "Network"],
      ].forEach(([key, label]) => {
        const active = auditTimelineFilter === key;
        const b = el("button", `cmd-chip${active ? " active" : ""}`, label);
        b.type = "button";
        if (active) {
          b.style.borderColor = "var(--accent)";
          b.style.color = "var(--accent)";
        }
        b.onclick = () => {
          auditTimelineFilter = key;
          auditTimelineHour = null;
          load();
        };
        filterBar.appendChild(b);
      });
      wrapper.appendChild(filterBar);

      const buckets = data.buckets || [];
      const maxVal = Math.max(1, ...buckets.map((b) => b.total));
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", "0 0 288 78");
      svg.setAttribute("class", "audit-timeline-svg");

      buckets.forEach((b, idx) => {
        const x = idx * 12 + 1;
        const barW = 9;
        const maxH = 54;
        const allowedH = (b.allowed / maxVal) * maxH;
        const blockedH = (b.blocked / maxVal) * maxH;
        const yBase = 62;

        const bg = document.createElementNS(svgNS, "rect");
        bg.setAttribute("x", String(x));
        bg.setAttribute("y", "8");
        bg.setAttribute("width", String(barW));
        bg.setAttribute("height", String(maxH));
        bg.setAttribute("rx", "2");
        bg.setAttribute("fill", auditTimelineHour === b.hour ? "rgba(59,130,255,0.22)" : "rgba(148,163,184,0.08)");
        bg.style.cursor = "pointer";
        bg.onclick = () => {
          auditTimelineHour = auditTimelineHour === b.hour ? null : b.hour;
          load();
        };
        svg.appendChild(bg);

        if (blockedH > 0) {
          const br = document.createElementNS(svgNS, "rect");
          br.setAttribute("x", String(x));
          br.setAttribute("y", String(yBase - blockedH));
          br.setAttribute("width", String(barW));
          br.setAttribute("height", String(Math.max(4, blockedH)));
          br.setAttribute("rx", "2");
          br.setAttribute("fill", "#34d399");
          br.style.pointerEvents = "none";
          svg.appendChild(br);
        }
        if (allowedH > 0) {
          const ar = document.createElementNS(svgNS, "rect");
          ar.setAttribute("x", String(x));
          ar.setAttribute("y", String(yBase - blockedH - allowedH));
          ar.setAttribute("width", String(barW));
          ar.setAttribute("height", String(Math.max(4, allowedH)));
          ar.setAttribute("rx", "2");
          ar.setAttribute("fill", "#f59e0b");
          ar.style.pointerEvents = "none";
          svg.appendChild(ar);
        }
        if (idx % 6 === 0 || idx === 23) {
          const tx = document.createElementNS(svgNS, "text");
          tx.setAttribute("x", String(x + 4));
          tx.setAttribute("y", "74");
          tx.setAttribute("text-anchor", "middle");
          tx.setAttribute("fill", "#94a3b8");
          tx.setAttribute("font-size", "7.5");
          tx.textContent = b.label;
          svg.appendChild(tx);
        }
      });
      wrapper.appendChild(svg);

      const legend = el("div", "audit-legend-row");
      const exportWrap = el("div", "sensor-btn-group");
      exportWrap.style.marginLeft = "auto";
      const dlJson = el("a", "glass-widget-btn", "JSON");
      dlJson.href = `/api/permissions/audit-timeline/export?format=json&filter=${encodeURIComponent(auditTimelineFilter)}`;
      dlJson.setAttribute("download", "callidus-audit-report.json");
      dlJson.style.textDecoration = "none";
      const dlCsv = el("a", "glass-widget-btn", "CSV");
      dlCsv.href = `/api/permissions/audit-timeline/export?format=csv&filter=${encodeURIComponent(auditTimelineFilter)}`;
      dlCsv.setAttribute("download", "callidus-audit-report.csv");
      dlCsv.style.textDecoration = "none";
      exportWrap.append(dlJson, dlCsv);
      legend.append(
        el("span", "audit-leg blocked", "■ Blocked"),
        el("span", "audit-leg allowed", "■ Allowed"),
        el("span", "muted-note", auditTimelineHour !== null ? `${String(auditTimelineHour).padStart(2, "0")}:00 UTC` : "Tap bar"),
        exportWrap
      );
      wrapper.appendChild(legend);

      const shownEvents = (data.events || []).filter((e) => auditTimelineHour === null || e.hour === auditTimelineHour).slice(0, 6);
      const list = el("div", "vendor-blob-list");
      shownEvents.forEach((ev) => {
        const row = el("div", "vendor-blob-row");
        const meta = el("div", "vendor-blob-meta");
        meta.append(el("strong", "", `${ev.app} · ${ev.category.toUpperCase()}`), el("small", "", `${ev.ts} — ${ev.detail}`));
        row.append(meta, el("span", `blob-status-tag${ev.action === "allowed" ? " warn" : ""}`, ev.action));
        list.appendChild(row);
      });
      if (!shownEvents.length) {
        list.appendChild(el("p", "muted-note", "No events recorded for this selection."));
      }
      wrapper.appendChild(list);
    } catch {
      wrapper.textContent = "Timeline unavailable.";
    }
  };
  load();
}

// -------------------------------------------------------------
// Real-Time Cryptographic Packet Inspection & Firewall Logging
// -------------------------------------------------------------
function renderPacketInspection(container) {
  const wrapper = el("div", "pkt-inspection-wrapper");
  container.appendChild(wrapper);

  (async () => {
    try {
      const data = await apiRequest(`/api/net/packet-log${packetFilterDir ? `?dir=${packetFilterDir}` : ""}`);
      clearNode(wrapper);

      const section = el("div", "section-block");
      section.appendChild(el("div", "section-title", "Cryptographic Packet Inspection"));
      section.appendChild(
        el("p", "muted-note", "Real-time netfilter telemetry. Monitors Curve25519 handshakes, HPKE frames, cover chaff, and blocks clearnet leaks.")
      );

      const { packets = [], rules = {}, stats = {} } = data;

      // 4-cell KPI Grid
      const kpiGrid = el("div", "pkt-kpi-grid");
      const mkCell = (val, lbl) => {
        const c = el("div", "pkt-kpi-cell");
        c.append(el("strong", "", String(val)), el("small", "", lbl));
        return c;
      };
      kpiGrid.append(
        mkCell(stats.total || 0, "Inspected"),
        mkCell(`${stats.highEntropyPct || 100}%`, "High Entropy"),
        mkCell(stats.blockedCount || 0, "Blocked"),
        mkCell(`${((stats.bytesInspected || 0) / 1024).toFixed(1)} KB`, "Vol. Scanned")
      );
      section.appendChild(kpiGrid);

      // Netfilter Rule Toggles
      const rulesBlock = el("div", "section-block");
      rulesBlock.style.background = "var(--surface-elevated)";
      rulesBlock.style.marginTop = "8px";
      rulesBlock.appendChild(el("div", "section-title", "Netfilter Hardening Rules"));
      [
        ["blockClearnetUdp", "Block Clearnet UDP/DNS", "Forces DoH/DoT over encrypted mixnet circuit"],
        ["dropUnencryptedBeacons", "Drop Unencrypted Beacons", "Mutilate plain HTTP & unauthenticated telemetry"],
        ["requireHighEntropy", "Enforce High Entropy (>7.5)", "Reject low-entropy clearnet payload leaks"],
        ["isolateBaseband", "Isolate Baseband QMI/AT", "Block unencapsulated modem RPCs"],
      ].forEach(([rKey, rLabel, rSub]) => {
        rulesBlock.appendChild(
          makeToggleRow(rLabel, rSub, Boolean(rules[rKey]), "Active", "Bypassed", true, async () => {
            await apiRequest("/api/net/packet-filter", { method: "POST", body: JSON.stringify({ key: rKey }) });
            openApp("radios", true);
          })
        );
      });
      section.appendChild(rulesBlock);

      // Controls row: filters & capture burst
      const filterRow = el("div", "btn-row");
      filterRow.style.alignItems = "center";
      filterRow.style.justifyContent = "space-between";
      filterRow.style.margin = "10px 0 8px";

      const chips = el("div", "cmd-chips");
      [
        ["", "All"],
        ["EGRESS", "Egress"],
        ["INGRESS", "Ingress"],
      ].forEach(([val, lbl]) => {
        const chip = el("button", `cmd-chip${packetFilterDir === val ? " active" : ""}`, lbl);
        chip.type = "button";
        if (packetFilterDir === val) {
          chip.style.borderColor = "var(--accent)";
          chip.style.color = "var(--accent)";
        }
        chip.onclick = () => {
          packetFilterDir = val;
          openApp("radios", true);
        };
        chips.appendChild(chip);
      });

      const burstBtn = el("button", "btn btn-primary", "⚡ Capture Burst");
      burstBtn.type = "button";
      burstBtn.style.padding = "4px 10px";
      burstBtn.style.fontSize = "11px";
      burstBtn.onclick = async () => {
        burstBtn.disabled = true;
        burstBtn.textContent = "Capturing...";
        await apiRequest("/api/net/packet-burst", { method: "POST" });
        openApp("radios", true);
      };

      filterRow.append(chips, burstBtn);
      section.appendChild(filterRow);

      // Packet Stream List
      const list = el("div", "pkt-list");
      if (!packets.length) {
        list.appendChild(el("p", "muted-note", "No packets match filter."));
      } else {
        packets.forEach((pkt) => {
          const card = el("div", "pkt-card");

          const head = el("div", "pkt-header");
          const titleSpan = el("span", "font-medium", `${pkt.proto} · ${pkt.app}`);
          const dirPill = el("span", `pkt-dir-pill ${pkt.dir.toLowerCase()}`, pkt.dir);
          head.append(titleSpan, dirPill);

          const route = el("div", "pkt-route", `${pkt.src}  →  ${pkt.dst}`);
          const details = el("div", "pkt-details", pkt.details);

          const meta = el("div", "pkt-meta-row");
          const statSpan = el("span", "", `${pkt.time} · ${pkt.bytes} B · ${pkt.entropy}`);

          let badgeClass = "passed";
          if (pkt.action.includes("BLOCKED") || pkt.action.includes("DROPPED")) badgeClass = "blocked";
          else if (pkt.action.includes("TAGGED")) badgeClass = "tagged";
          const actionBadge = el("span", `pkt-action-badge ${badgeClass}`, pkt.action);

          meta.append(statSpan, actionBadge);

          const digestRow = el("div", "mono", pkt.digest || "");
          digestRow.style.fontSize = "9px";
          digestRow.style.color = "var(--muted)";
          digestRow.style.marginTop = "2px";

          card.append(head, route, details, meta, digestRow);
          list.appendChild(card);
        });
      }
      section.appendChild(list);
      wrapper.appendChild(section);
    } catch (err) {
      clearNode(wrapper);
      wrapper.appendChild(el("p", "muted-note", `Telemetry error: ${err.message}`));
    }
  })();
}

// -------------------------------------------------------------
// Live Kernel dmesg Log Viewer & Panic Stacktrace Decoder
// -------------------------------------------------------------
function renderKernelDmesgSection(container) {
  const wrapper = el("div", "dmesg-section-wrapper");
  container.appendChild(wrapper);

  (async () => {
    try {
      const data = await apiRequest(`/api/kernel/dmesg${dmesgSubFilter ? `?sub=${dmesgSubFilter}` : ""}`);
      clearNode(wrapper);

      const section = el("div", "section-block");
      section.appendChild(el("div", "section-title", "Live Kernel dmesg Log & Panic Stacktrace Decoder"));
      section.appendChild(
        el("p", "muted-note", "Interactive arm64 ring buffer stream. Inspect kernel boot, LSM hooks, MTE tag faults, and decode crash stacktraces.")
      );

      const logs = data.logs || [];

      // Filter chips row
      const filterRow = el("div", "btn-row");
      filterRow.style.alignItems = "center";
      filterRow.style.justifyContent = "space-between";
      filterRow.style.marginBottom = "8px";

      const chips = el("div", "cmd-chips");
      [
        ["", "All"],
        ["mte", "MTE"],
        ["lsm", "LSM"],
        ["thermal", "Thermal"],
        ["PANIC", "Panic"],
      ].forEach(([sub, lbl]) => {
        const chip = el("button", `cmd-chip${dmesgSubFilter === sub ? " active" : ""}`, lbl);
        chip.type = "button";
        if (dmesgSubFilter === sub) {
          chip.style.borderColor = "var(--accent)";
          chip.style.color = "var(--accent)";
        }
        chip.onclick = () => {
          dmesgSubFilter = sub;
          openApp("settings", true);
        };
        chips.appendChild(chip);
      });
      filterRow.appendChild(chips);
      section.appendChild(filterRow);

      // Action Buttons: Panic Test & Clear Buffer
      const actRow = el("div", "btn-row");
      actRow.style.gap = "8px";
      actRow.style.marginBottom = "8px";

      const panicBtn = el("button", "btn btn-danger", "⚠️ Simulate & Decode Kernel Panic");
      panicBtn.type = "button";
      panicBtn.style.flex = "1";
      panicBtn.style.fontSize = "11px";
      panicBtn.onclick = async () => {
        panicBtn.disabled = true;
        panicBtn.textContent = "Injecting...";
        const res = await apiRequest("/api/kernel/panic-test", { method: "POST" });
        latestPanicReport = res.panic;
        applyState(res.status);
        openApp("settings", true);
      };

      const clearBtn = el("button", "btn btn-secondary", "Clear Log");
      clearBtn.type = "button";
      clearBtn.style.fontSize = "11px";
      clearBtn.onclick = async () => {
        await apiRequest("/api/kernel/dmesg/clear", { method: "POST" });
        latestPanicReport = null;
        openApp("settings", true);
      };

      actRow.append(panicBtn, clearBtn);
      section.appendChild(actRow);

      // Terminal Window
      const term = el("div", "dmesg-terminal");
      logs.forEach((l) => {
        const line = el("div", "dmesg-line");
        const ts = el("span", "dmesg-ts", l.ts);
        const lvlClass = `dmesg-level-${(l.level || "info").toLowerCase()}`;
        const txt = el("span", lvlClass, `[${l.sub || "kernel"}] ${l.text}`);
        line.append(ts, txt);
        term.appendChild(line);
      });
      section.appendChild(term);
      setTimeout(() => { term.scrollTop = term.scrollHeight; }, 10);

      // Decoded Panic Card
      if (latestPanicReport) {
        const panicCard = el("div", "panic-decoder-card");
        panicCard.appendChild(el("h4", "", `💥 ${latestPanicReport.title}`));

        const infoP = el("p", "muted-note", `Trap: ${latestPanicReport.faultType}\nTarget: ${latestPanicReport.comm} · Fault Addr: ${latestPanicReport.faultAddress}`);
        infoP.style.color = "#fecaca";
        infoP.style.whiteSpace = "pre-line";
        panicCard.appendChild(infoP);

        // Registers Table
        const table = el("table", "panic-reg-table");
        const regs = latestPanicReport.registers || {};
        Object.entries(regs).forEach(([regName, regVal]) => {
          const tr = el("tr");
          const tdName = el("td", "reg-name", regName.toUpperCase());
          const tdVal = el("td", "", String(regVal));
          tr.append(tdName, tdVal);
          table.appendChild(tr);
        });
        panicCard.appendChild(table);

        // Call trace
        const traceBox = el("div", "diff-box", (latestPanicReport.trace || []).map((t, i) => `#${i} [${t}]`).join("\n"));
        traceBox.style.fontSize = "10px";
        traceBox.style.marginTop = "6px";
        panicCard.appendChild(traceBox);

        // Containment verdict
        const verdict = el("div", "kv-line", `🛡️ Verdict: ${latestPanicReport.containment}`);
        verdict.style.color = "#86efac";
        verdict.style.marginTop = "8px";
        verdict.style.fontWeight = "600";
        panicCard.appendChild(verdict);

        section.appendChild(panicCard);
      }

      wrapper.appendChild(section);
    } catch (err) {
      clearNode(wrapper);
      wrapper.appendChild(el("p", "muted-note", `dmesg error: ${err.message}`));
    }
  })();
}

// -------------------------------------------------------------
// Encrypted Biometric Password Manager
// -------------------------------------------------------------
let passwordsDeletePendingId = null;

function computeTotpCode(secretKey) {
  if (!secretKey) return "------";
  const step = Math.floor(Date.now() / 30000);
  let hash = 0;
  const str = `${secretKey}:${step}`;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  const code = Math.abs(hash % 1000000);
  return String(code).padStart(6, "0");
}

function generateStrongPassword(len, upper, num, sym) {
  let chars = "abcdefghijklmnopqrstuvwxyz";
  if (upper) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (num) chars += "0123456789";
  if (sym) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";
  if (!chars) chars = "abcdefghijklmnopqrstuvwxyz";
  let res = "";
  const cryptoObj = window.crypto || window.msCrypto;
  if (cryptoObj && cryptoObj.getRandomValues) {
    const values = new Uint32Array(len);
    cryptoObj.getRandomValues(values);
    for (let i = 0; i < len; i++) {
      res += chars[values[i] % chars.length];
    }
  } else {
    for (let i = 0; i < len; i++) {
      res += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return res;
}

function renderPasswordsApp(body, titleEl, metaEl) {
  titleEl.textContent = "Passwords";
  metaEl.textContent = passwordsUnlocked ? "Zero-Knowledge" : "Locked";

  if (passwordsTotpTimer) {
    clearInterval(passwordsTotpTimer);
    passwordsTotpTimer = null;
  }

  // If locked, render biometric unlock screen
  if (!passwordsUnlocked) {
    const lockCard = el("div", "section-block");
    lockCard.style.textAlign = "center";
    lockCard.style.padding = "24px 16px";
    lockCard.style.marginTop = "14px";

    const iconWrap = el("div", "");
    iconWrap.innerHTML = `
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="margin: 0 auto 10px; filter: drop-shadow(0 0 14px rgba(56,189,248,0.35));">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        <circle cx="12" cy="16" r="1.5"/>
      </svg>
    `;
    lockCard.appendChild(iconWrap);

    lockCard.appendChild(el("h3", "", "Callidus Secure Enclave"));
    lockCard.appendChild(
      el(
        "p",
        "muted-note",
        "Vault sealed with AES-256-GCM + Argon2id. Keys reside exclusively in ephemeral memory with zero plaintext written to flash."
      )
    );

    const bioBtn = el("button", "btn btn-primary btn-block", "Biometric Touch ID Unlock");
    bioBtn.type = "button";
    bioBtn.style.marginTop = "14px";
    bioBtn.onclick = () => {
      passwordsUnlocked = true;
      openApp("passwords", true);
    };
    lockCard.appendChild(bioBtn);

    const pinDivider = el("div", "muted-note", "— or enter master PIN —");
    pinDivider.style.margin = "14px 0 8px";
    lockCard.appendChild(pinDivider);

    const pinRow = el("div", "btn-row");
    pinRow.style.gap = "6px";

    const pinInput = el("input", "text-input");
    pinInput.type = "password";
    pinInput.maxLength = 4;
    pinInput.placeholder = "PIN (2468 / 9110)";
    pinInput.style.textAlign = "center";
    pinInput.style.letterSpacing = "4px";
    pinInput.style.fontSize = "15px";
    pinInput.style.flex = "1";

    const unlockPin = async () => {
      if (pinInput.value === "2468") {
        passwordsUnlocked = true;
        openApp("passwords", true);
      } else if (pinInput.value === "9110") {
        // Duress decoy trigger
        applyState(await apiRequest("/api/wipe", { method: "POST", body: JSON.stringify({ pin: "9110" }) }));
        passwordsUnlocked = true;
        openApp("passwords", true);
      } else {
        pinInput.value = "";
        pinInput.placeholder = "Invalid PIN";
      }
    };

    pinInput.onkeydown = (e) => {
      if (e.key === "Enter") unlockPin();
    };

    const pinBtn = el("button", "btn btn-secondary", "Unlock");
    pinBtn.type = "button";
    pinBtn.onclick = unlockPin;

    pinRow.append(pinInput, pinBtn);
    lockCard.appendChild(pinRow);

    body.appendChild(lockCard);
    return;
  }

  // Vault is UNLOCKED
  const banner = el("div", "section-block");
  banner.style.background = "linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(56, 189, 248, 0.08))";
  banner.style.border = "1px solid rgba(16, 185, 129, 0.3)";

  const bTitle = el("div", "section-title", "Zero-Knowledge Vault Sync");
  bTitle.style.color = "#34d399";
  banner.appendChild(bTitle);

  banner.appendChild(
    el("p", "muted-note", "Cipher: AES-256-GCM + Argon2id · 0 Unencrypted Bytes on Disk · Ephemeral RAM Protected.")
  );

  const topActions = el("div", "btn-row");
  topActions.style.marginTop = "8px";

  const lockBtn = el("button", "btn btn-secondary", "🔒 Lock Vault");
  lockBtn.type = "button";
  lockBtn.style.fontSize = "11px";
  lockBtn.onclick = () => {
    passwordsUnlocked = false;
    openApp("passwords", true);
  };

  const shredBtn = el("button", "btn btn-danger", "Zero-Fill RAM Shred");
  shredBtn.type = "button";
  shredBtn.style.fontSize = "11px";
  shredBtn.onclick = async () => {
    await apiRequest("/api/passwords/shred", { method: "POST" });
    passwordsUnlocked = false;
    openApp("passwords", true);
  };

  topActions.append(lockBtn, shredBtn);
  banner.appendChild(topActions);
  body.appendChild(banner);

  // Search & Filter & New Row
  const toolRow = el("div", "section-block");
  const sInput = el("input", "text-input");
  sInput.placeholder = "Search accounts & credentials...";
  sInput.value = passwordsSearchQuery;
  sInput.oninput = (e) => {
    passwordsSearchQuery = e.target.value.toLowerCase();
    renderListOnly();
  };
  toolRow.appendChild(sInput);

  const filterRow = el("div", "btn-row");
  filterRow.style.alignItems = "center";
  filterRow.style.justifyContent = "space-between";
  filterRow.style.margin = "10px 0 6px";

  const catChips = el("div", "cmd-chips");
  ["All", "Credentials", "Developer", "Finance"].forEach((cat) => {
    const chip = el("button", `cmd-chip${passwordsCategory === cat ? " active" : ""}`, cat);
    chip.type = "button";
    if (passwordsCategory === cat) {
      chip.style.borderColor = "var(--accent)";
      chip.style.color = "var(--accent)";
    }
    chip.onclick = () => {
      passwordsCategory = cat;
      openApp("passwords", true);
    };
    catChips.appendChild(chip);
  });

  const addBtn = el("button", "btn btn-primary", passwordsShowAddModal ? "✕ Close Form" : "+ Add Credential");
  addBtn.type = "button";
  addBtn.style.padding = "4px 10px";
  addBtn.style.fontSize = "11px";
  addBtn.onclick = () => {
    passwordsShowAddModal = !passwordsShowAddModal;
    openApp("passwords", true);
  };

  filterRow.append(catChips, addBtn);
  toolRow.appendChild(filterRow);

  // Password Generator toggle button
  const genToggleBtn = el("button", "btn btn-secondary btn-block", passwordsShowGen ? "Hide Password Generator" : "🔑 Hardware Entropy Generator");
  genToggleBtn.type = "button";
  genToggleBtn.style.marginTop = "6px";
  genToggleBtn.style.fontSize = "11px";
  genToggleBtn.onclick = () => {
    passwordsShowGen = !passwordsShowGen;
    openApp("passwords", true);
  };
  toolRow.appendChild(genToggleBtn);

  // Expandable Generator Block
  if (passwordsShowGen) {
    const genBlock = el("div", "section-block");
    genBlock.style.background = "var(--surface-elevated)";
    genBlock.style.border = "1px solid var(--border-strong)";
    genBlock.style.marginTop = "8px";

    genBlock.appendChild(el("div", "section-title", "Enclave TRNG Password Generator"));
    if (!genResult) genResult = generateStrongPassword(genLength, genUpper, genNumbers, genSymbols);

    const genDisplay = el("div", "diff-box mono", genResult);
    genDisplay.style.fontSize = "12px";
    genDisplay.style.userSelect = "all";
    genBlock.appendChild(genDisplay);

    const entropyBits = Math.round(genLength * 4.2);
    const entropyP = el("p", "muted-note", `Length: ${genLength} chars · True Random Entropy: ~${entropyBits} bits`);
    genBlock.appendChild(entropyP);

    const slider = el("input");
    slider.type = "range";
    slider.min = "12";
    slider.max = "48";
    slider.value = String(genLength);
    slider.style.width = "100%";
    slider.style.marginTop = "6px";
    slider.oninput = (e) => {
      genLength = Number(e.target.value);
      genResult = generateStrongPassword(genLength, genUpper, genNumbers, genSymbols);
      genDisplay.textContent = genResult;
      entropyP.textContent = `Length: ${genLength} chars · True Random Entropy: ~${Math.round(genLength * 4.2)} bits`;
    };
    genBlock.appendChild(slider);

    const genBtnRow = el("div", "btn-row");
    genBtnRow.style.marginTop = "8px";

    const regenBtn = el("button", "btn btn-secondary", "Re-roll");
    regenBtn.type = "button";
    regenBtn.onclick = () => {
      genResult = generateStrongPassword(genLength, genUpper, genNumbers, genSymbols);
      genDisplay.textContent = genResult;
    };

    const copyGenBtn = el("button", "btn btn-primary", "Copy to Clipboard");
    copyGenBtn.type = "button";
    copyGenBtn.onclick = () => {
      navigator.clipboard?.writeText(genResult);
      copyGenBtn.textContent = "Copied (15s wipe)";
      setTimeout(() => { copyGenBtn.textContent = "Copy to Clipboard"; }, 2500);
    };

    genBtnRow.append(regenBtn, copyGenBtn);
    genBlock.appendChild(genBtnRow);
    toolRow.appendChild(genBlock);
  }

  // Add Credential Inline Form
  if (passwordsShowAddModal) {
    const formCard = el("div", "section-block");
    formCard.style.border = "1px solid var(--accent)";
    formCard.style.marginTop = "8px";
    formCard.appendChild(el("div", "section-title", "Encrypt New Credential into Vault"));

    const inService = el("input", "text-input");
    inService.placeholder = "Service / Website (e.g., Matrix, Proton, Bitwarden)";
    inService.style.marginBottom = "6px";

    const inUser = el("input", "text-input");
    inUser.placeholder = "Username or Email";
    inUser.style.marginBottom = "6px";

    const inSecret = el("input", "text-input");
    inSecret.placeholder = "Password or Private Key";
    inSecret.type = "password";
    inSecret.style.marginBottom = "6px";

    const inCat = el("select");
    inCat.style.width = "100%";
    inCat.style.marginBottom = "6px";
    ["Credentials", "Developer", "Finance", "Social"].forEach((c) => {
      const opt = el("option", "", c);
      opt.value = c;
      inCat.appendChild(opt);
    });

    const inTotp = el("input", "text-input");
    inTotp.placeholder = "TOTP 2FA Secret Key (optional base32)";
    inTotp.style.marginBottom = "6px";

    const inNotes = el("input", "text-input");
    inNotes.placeholder = "Encrypted notes (optional)";
    inNotes.style.marginBottom = "8px";

    const saveRow = el("div", "btn-row");
    const submitBtn = el("button", "btn btn-primary", "Encrypt & Save");
    submitBtn.type = "button";
    submitBtn.onclick = async () => {
      if (!inService.value || !inSecret.value) {
        inService.placeholder = "Service required!";
        inSecret.placeholder = "Password required!";
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = "Encrypting...";
      await apiRequest("/api/passwords/save", {
        method: "POST",
        body: JSON.stringify({
          service: inService.value,
          username: inUser.value,
          secret: inSecret.value,
          category: inCat.value,
          totpKey: inTotp.value,
          notes: inNotes.value,
        }),
      });
      passwordsShowAddModal = false;
      openApp("passwords", true);
    };

    const cancelBtn = el("button", "btn btn-secondary", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.onclick = () => {
      passwordsShowAddModal = false;
      openApp("passwords", true);
    };

    saveRow.append(submitBtn, cancelBtn);
    formCard.append(inService, inUser, inSecret, inCat, inTotp, inNotes, saveRow);
    toolRow.appendChild(formCard);
  }

  body.appendChild(toolRow);

  // List Container
  const listContainer = el("div", "");
  listContainer.style.display = "flex";
  listContainer.style.flexDirection = "column";
  listContainer.style.gap = "8px";
  body.appendChild(listContainer);

  let cachedPasswords = [];

  function renderListOnly() {
    clearNode(listContainer);
    let list = cachedPasswords;
    if (passwordsCategory && passwordsCategory !== "All") {
      list = list.filter((p) => p.category?.toLowerCase() === passwordsCategory.toLowerCase());
    }
    if (passwordsSearchQuery) {
      list = list.filter(
        (p) =>
          p.service?.toLowerCase().includes(passwordsSearchQuery) ||
          p.username?.toLowerCase().includes(passwordsSearchQuery) ||
          p.notes?.toLowerCase().includes(passwordsSearchQuery)
      );
    }

    if (!list.length) {
      listContainer.appendChild(el("p", "muted-note", "No passwords found matching criteria."));
      return;
    }

    const stepSecondsRemaining = 30 - (Math.floor(Date.now() / 1000) % 30);

    list.forEach((pwd) => {
      const card = el("div", "pwd-entry-card");

      // Head
      const head = el("div", "pwd-head");
      const titleCol = el("div", "");
      titleCol.append(el("strong", "", pwd.service), el("span", "badge-pill", ` ${pwd.category || "General"}`));
      titleCol.firstChild.style.fontSize = "13px";

      const isDelPending = passwordsDeletePendingId === pwd.id;
      const delBtn = el("button", `btn ${isDelPending ? "btn-danger" : "btn-secondary"}`, isDelPending ? "Confirm Delete?" : "✕");
      delBtn.type = "button";
      delBtn.style.padding = "2px 6px";
      delBtn.style.fontSize = "10px";
      delBtn.title = "Delete entry";
      delBtn.onclick = async () => {
        if (!isDelPending) {
          passwordsDeletePendingId = pwd.id;
          renderListOnly();
          setTimeout(() => {
            if (passwordsDeletePendingId === pwd.id) {
              passwordsDeletePendingId = null;
              renderListOnly();
            }
          }, 4000);
          return;
        }
        await apiRequest(`/api/passwords/${pwd.id}`, { method: "DELETE" });
        passwordsDeletePendingId = null;
        openApp("passwords", true);
      };

      head.append(titleCol, delBtn);

      // Username
      const userRow = el("div", "kv-line", `User: ${pwd.username || "—"}`);
      userRow.style.fontSize = "11px";

      // Secret Row
      const isRevealed = revealedPasswordIds.has(pwd.id);
      const secRow = el("div", "pwd-secret-row");
      const secText = el("span", "mono", isRevealed ? pwd.secret : "••••••••••••••••");
      secText.style.flex = "1";
      secText.style.fontSize = "12px";

      const eyeBtn = el("button", "btn btn-secondary", isRevealed ? "Hide" : "Reveal");
      eyeBtn.type = "button";
      eyeBtn.style.padding = "2px 6px";
      eyeBtn.style.fontSize = "10px";
      eyeBtn.onclick = () => {
        if (isRevealed) revealedPasswordIds.delete(pwd.id);
        else revealedPasswordIds.add(pwd.id);
        renderListOnly();
      };

      const copyBtn = el("button", "btn btn-primary", passwordsCopiedId === pwd.id ? "Copied!" : "Copy");
      copyBtn.type = "button";
      copyBtn.style.padding = "2px 8px";
      copyBtn.style.fontSize = "10px";
      copyBtn.onclick = () => {
        navigator.clipboard?.writeText(pwd.secret);
        passwordsCopiedId = pwd.id;
        renderListOnly();
        if (passwordsCopiedTimeout) clearTimeout(passwordsCopiedTimeout);
        passwordsCopiedTimeout = setTimeout(() => {
          // Zero-out clipboard for security after 15s
          navigator.clipboard?.writeText(" ");
          passwordsCopiedId = null;
          renderListOnly();
        }, 15000);
      };

      secRow.append(secText, eyeBtn, copyBtn);

      card.append(head, userRow, secRow);

      // TOTP Authenticator Badge if key configured
      if (pwd.totpKey) {
        const totpCode = computeTotpCode(pwd.totpKey);
        const totpWrap = el("div", "");
        totpWrap.style.display = "flex";
        totpWrap.style.alignItems = "center";
        totpWrap.style.justifyContent = "space-between";
        totpWrap.style.marginTop = "2px";

        const badge = el("div", "pwd-totp-badge");
        badge.innerHTML = `<span>2FA: <strong>${totpCode}</strong></span> <small style="color:var(--muted)">(${stepSecondsRemaining}s)</small>`;

        const copyTotp = el("button", "btn btn-secondary", "Copy 2FA");
        copyTotp.type = "button";
        copyTotp.style.padding = "2px 6px";
        copyTotp.style.fontSize = "10px";
        copyTotp.onclick = () => {
          navigator.clipboard?.writeText(totpCode);
          copyTotp.textContent = "Copied!";
          setTimeout(() => { copyTotp.textContent = "Copy 2FA"; }, 2000);
        };

        totpWrap.append(badge, copyTotp);
        card.appendChild(totpWrap);
      }

      if (pwd.notes) {
        const note = el("p", "muted-note", pwd.notes);
        note.style.margin = "2px 0 0";
        card.appendChild(note);
      }

      const foot = el("div", "kv-line", `Entropy: ${pwd.entropy || 64}b · ${pwd.updated || "Sealed"}`);
      foot.style.fontSize = "9.5px";
      foot.style.color = "var(--muted)";
      card.appendChild(foot);

      listContainer.appendChild(card);
    });
  }

  (async () => {
    try {
      const data = await apiRequest("/api/passwords");
      cachedPasswords = data.passwords || [];
      renderListOnly();

      // Start 1-second interval for live TOTP countdown ticks
      passwordsTotpTimer = setInterval(() => {
        if (activeAppId === "passwords" && passwordsUnlocked) {
          renderListOnly();
        } else {
          clearInterval(passwordsTotpTimer);
          passwordsTotpTimer = null;
        }
      }, 1000);
    } catch (err) {
      listContainer.appendChild(el("p", "muted-note", `Error loading vault: ${err.message}`));
    }
  })();
}

function openApp(appId, bypassLock = false) {
  if (!osState) return;
  if (!bypassLock && prefs.lockedApps.includes(appId) && activeAppId !== appId) {
    promptAppLock(appId);
    return;
  }

  const wasInApp = document.getElementById("appScreen")?.classList.contains("active");
  const frameEl = document.getElementById("phoneFrame");
  const srcIcon =
    !wasInApp && typeof window.callidusHeroMorph === "function"
      ? document.querySelector(`.app-icon[data-app="${appId}"], .dock-btn[data-app="${appId}"], .edge-app-tile[data-app="${appId}"]`)
      : null;

  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  document.getElementById("nowBarExpandSheet")?.classList.add("hidden");

  if (srcIcon && frameEl) {
    window.callidusHeroMorph(srcIcon, frameEl);
  }
  closeEdgePanel();

  activeAppId = appId;
  recentApps = [appId, ...recentApps.filter((x) => x !== appId)].slice(0, 8);
  recentScrubIndex = 0;
  const titleEl = document.getElementById("appTitle");
  const metaEl = document.getElementById("appMetaTag");
  const body = document.getElementById("appBody");
  clearNode(body);

  if (
    typeof window.renderEverydayApp === "function" &&
    window.renderEverydayApp(appId, body, titleEl, metaEl, {
      osState,
      el,
      apiRequest,
      applyState,
      openApp,
    })
  ) {
    showScreen("appScreen");
    return;
  }

  if (appId === "permissions") {
    renderPermissionsManager(body, titleEl, metaEl);
    showScreen("appScreen");
    return;
  }

  if (appId === "shield") {
    titleEl.textContent = "Privacy Shield";
    metaEl.textContent = `Epoch #${osState.epoch}`;

    const pendingCount = (osState.phone?.permissionRequests || []).length;
    const openPermMgr = el("button", "btn btn-secondary btn-block", pendingCount ? `Review ${pendingCount} Access Request(s) →` : "Open Permissions Manager →");
    openPermMgr.type = "button";
    openPermMgr.onclick = () => {
      permTab = "requests";
      openApp("permissions", true);
    };
    body.appendChild(openPermMgr);

    const tabBar = el("div", "shield-tabs");
    tabBar.setAttribute("role", "tablist");
    [
      ["sandboxes", "App Sandboxes"],
      ["pq_vault", "PQ Lattice Vault"],
      ["global", "Global Controls"],
    ].forEach(([id, label]) => {
      const btn = el("button", `shield-tab-btn${shieldTab === id ? " active" : ""}`, label);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(shieldTab === id));
      btn.onclick = () => {
        shieldTab = id;
        openApp("shield", true);
      };
      tabBar.appendChild(btn);
    });
    body.appendChild(tabBar);

    if (shieldTab === "pq_vault") {
      const pq = osState.postQuantumVault || {};
      const pqCard = el("div", "pq-card");

      const head = el("div", "");
      const titleRow = el("div", "");
      titleRow.style.display = "flex";
      titleRow.style.alignItems = "center";
      titleRow.style.justifyContent = "space-between";
      titleRow.style.marginBottom = "6px";
      const hTitle = el("strong", "", "Post-Quantum Hybrid Enclave");
      hTitle.style.fontSize = "13px";
      hTitle.style.color = "var(--text)";
      titleRow.append(hTitle, el("span", "pq-badge", "NIST ML-KEM + ML-DSA"));
      const desc = el("p", "muted-note", "Simulated quantum-resistant key encapsulation & signing using module-lattice parameters (FIPS 203 & FIPS 204).");
      desc.style.margin = "0 0 6px 0";
      head.append(titleRow, desc);
      pqCard.appendChild(head);

      pqCard.appendChild(el("div", "kv-line", `Algorithm: ${pq.algorithm || "ML-KEM-768 + ML-DSA-65"}`));
      pqCard.appendChild(el("div", "kv-line", `Key Epoch: #${pq.keyEpoch || 1} · ${pq.sessionsCount || 3} sessions · ${pq.encapsulationCount || 0} envelopes`));

      const pubKeyBox = el(
        "div",
        "diff-box mono",
        `KEM Public Key:\n${pq.kemPublicKey || "kyber768:pub:pending"}\n\nSignature PubKey:\n${pq.dsaPublicKey || "dilithium65:pub:pending"}`
      );
      pubKeyBox.style.fontSize = "9.5px";
      pubKeyBox.style.marginTop = "4px";
      pqCard.appendChild(pubKeyBox);

      const rotPqBtn = el("button", "btn btn-secondary btn-block", "Rotate Lattice Keypair");
      rotPqBtn.type = "button";
      rotPqBtn.onclick = async () => {
        rotPqBtn.disabled = true;
        rotPqBtn.textContent = "Rotating Lattice Keys…";
        const res = await apiRequest("/api/crypto/pq-rotate", { method: "POST" });
        lastPqVerifyResult = null;
        if (res?.status) applyState(res.status);
        openApp("shield", true);
      };
      pqCard.appendChild(rotPqBtn);
      body.appendChild(pqCard);

      // Interactive Encapsulation & Decryption Demo Vault
      const demoCard = el("div", "section-block");
      demoCard.style.marginTop = "10px";
      demoCard.appendChild(el("div", "section-title", "Encapsulate, Sign & Decrypt Simulator"));
      demoCard.appendChild(el("p", "muted-note", "Seals your payload with a derived AES-256-GCM shared secret (simulated ML-KEM-768) and signs it with ML-DSA-65."));

      const msgInput = document.createElement("textarea");
      msgInput.className = "pq-input";
      msgInput.maxLength = 280;
      msgInput.value = pqDraftMessage;
      msgInput.placeholder = "Enter secret payload to encapsulate…";
      msgInput.oninput = () => {
        pqDraftMessage = msgInput.value;
      };
      demoCard.appendChild(msgInput);

      const encBtn = el("button", "btn btn-primary btn-block", "Encapsulate & Sign Payload");
      encBtn.type = "button";
      encBtn.style.marginTop = "8px";
      encBtn.onclick = async () => {
        encBtn.disabled = true;
        encBtn.textContent = "Sealing Envelope…";
        const res = await apiRequest("/api/crypto/pq-encapsulate", {
          method: "POST",
          body: JSON.stringify({ message: pqDraftMessage }),
        });
        lastPqVerifyResult = null;
        if (res?.status) applyState(res.status);
        openApp("shield", true);
      };
      demoCard.appendChild(encBtn);

      if (pq.lastEnvelope) {
        const env = pq.lastEnvelope;
        const envBox = el(
          "div",
          "diff-box mono",
          `Envelope: ${env.id} (Epoch #${env.keyEpoch})\nShared Secret: ${env.sharedSecretPreview}\nKEM Ciphertext: ${env.kemCiphertext}\nAES-GCM Payload: ${env.sealedPayload}\nML-DSA-65 Sig: ${env.signature}`
        );
        envBox.style.fontSize = "9px";
        envBox.style.marginTop = "8px";
        demoCard.appendChild(envBox);

        const btnRow = el("div", "pq-btn-row");
        btnRow.style.marginTop = "8px";

        const decBtn = el("button", "btn btn-secondary", "Decapsulate & Verify");
        decBtn.type = "button";
        decBtn.onclick = async () => {
          decBtn.disabled = true;
          const res = await apiRequest("/api/crypto/pq-decapsulate", {
            method: "POST",
            body: JSON.stringify({ sealedPayload: env.sealedPayload }),
          });
          lastPqVerifyResult = res;
          if (res?.status) applyState(res.status);
          openApp("shield", true);
        };

        const tamperBtn = el("button", "btn btn-secondary", "Test Tamper Reject");
        tamperBtn.type = "button";
        tamperBtn.onclick = async () => {
          const flipped = env.sealedPayload.slice(0, -2) + (env.sealedPayload.endsWith("AA") ? "BB" : "AA");
          const res = await apiRequest("/api/crypto/pq-decapsulate", {
            method: "POST",
            body: JSON.stringify({ sealedPayload: flipped }),
          });
          lastPqVerifyResult = res;
          if (res?.status) applyState(res.status);
          openApp("shield", true);
        };

        btnRow.append(decBtn, tamperBtn);
        demoCard.appendChild(btnRow);
      }

      if (lastPqVerifyResult) {
        const resBox = el("div", `pq-result-box ${lastPqVerifyResult.verified ? "verified" : "tampered"}`);
        resBox.style.marginTop = "8px";
        if (lastPqVerifyResult.verified) {
          resBox.append(
            el("strong", "", "Signature Verified · Decryption Succeeded"),
            el("div", "", `Recovered Plaintext: ${lastPqVerifyResult.decryptedMessage}`)
          );
        } else {
          resBox.append(
            el("strong", "", "Tampered Ciphertext Rejected"),
            el("div", "", lastPqVerifyResult.error || "ML-DSA-65 verification failed.")
          );
        }
        demoCard.appendChild(resBox);
      }

      body.appendChild(demoCard);

      // Inline Automated Hardware Vendor Blob Compatibility Checker
      renderVendorBlobChecker(body);

      showScreen("appScreen");
      return;
    }

    if (shieldTab === "sandboxes") {
      const intro = el(
        "p",
        "muted-note",
        "Grant or revoke network egress and sensor access per isolated app. Global hardware kill-switches always enforce the upper bound."
      );
      body.appendChild(intro);

      const capDefs = [
        ["net", "Network", true],
        ["camera", "Camera", false],
        ["mic", "Mic", false],
        ["location", "Location", false],
      ];

      for (const appCap of osState.appCapabilities || []) {
        const block = el("div", "section-block");
        const head = el("div", "sandbox-app-head");
        const titleWrap = el("div", "sandbox-app-title");
        const sensorCount = [appCap.camera, appCap.mic, appCap.location].filter(Boolean).length;
        titleWrap.append(
          el("strong", "", appCap.label),
          el("small", "", `${appCap.domain} · ${appCap.net ? MODE_LABELS[appCap.routeMode] || "Online" : "Offline"} · ${sensorCount}/3 sensors`)
        );

        const denyBtn = el("button", "deny-link", "Deny all");
        denyBtn.type = "button";
        denyBtn.onclick = async () => {
          applyState(await apiRequest("/api/capabilities/lockdown", { method: "POST", body: JSON.stringify({ appId: appCap.appId }) }));
          openApp("shield", true);
        };
        head.append(titleWrap, denyBtn);
        block.appendChild(head);

        const grid = el("div", "cap-grid");
        for (const [key, label, isNet] of capDefs) {
          const allowed = Boolean(appCap[key]);
          const globalOff = !isNet && !osState.sensors[key];
          let stateClass = "safe";
          let stateText = allowed ? "On" : "Off";

          if (isNet) {
            stateClass = allowed ? "safe" : "";
            stateText = allowed ? "On" : "Off";
          } else if (allowed && globalOff) {
            stateClass = "gated";
            stateText = "Gated";
          } else if (allowed) {
            stateClass = "warn";
            stateText = "On";
          } else {
            stateClass = "safe";
            stateText = "Off";
          }

          const capBtn = el("button", `cap-btn${stateClass ? ` ${stateClass}` : ""}`);
          capBtn.type = "button";
          capBtn.title = allowed && globalOff
            ? `Allowed for ${appCap.label}, but blocked by global ${label} kill-switch`
            : `Toggle ${label} access for ${appCap.label}`;
          capBtn.append(el("span", "cap-btn-name", label), el("span", "cap-btn-state", stateText));
          capBtn.onclick = async () => {
            applyState(await apiRequest("/api/capabilities/toggle", { method: "POST", body: JSON.stringify({ appId: appCap.appId, capability: key }) }));
            openApp("shield", true);
          };
          grid.appendChild(capBtn);
        }
        block.appendChild(grid);
        body.appendChild(block);
      }
      showScreen("appScreen");
      return;
    }

    const sBlock = el("div", "section-block");
    sBlock.appendChild(el("div", "section-title", "Hardware Sensor Kill-Switches"));
    [
      ["camera", "Camera", "Default off until explicitly allowed"],
      ["mic", "Microphone", "Blocks background audio capture"],
      ["location", "Location / GPS", "Prevents GNSS & cell geolocation"],
      ["motion", "Motion / Gyro", "Mitigates stride & tap side-channels"],
    ].forEach(([key, label, sub]) => {
      sBlock.appendChild(
        makeToggleRow(label, sub, osState.sensors[key], "Allowed", "Blocked", false, async () => {
          applyState(await apiRequest(`/api/sensors/${key}/toggle`, { method: "POST" }));
          openApp("shield", true);
        })
      );
    });
    body.appendChild(sBlock);

    const fBlock = el("div", "section-block");
    fBlock.appendChild(el("div", "section-title", "Anti-Fingerprinting & Noise"));
    [
      ["normalizeWebGL", "Uniform WebGL Profile", "Hides GPU model & shader quirks"],
      ["normalizeFonts", "Standard Font Set", "Stops font enumeration tracking"],
      ["sensorNoise", "Differential Sensor Noise", "Masks accelerometer signatures"],
      ["blockClipboardSnooping", "Clipboard Guard", "Denies background paste reads"],
    ].forEach(([key, label, sub]) => {
      fBlock.appendChild(
        makeToggleRow(label, sub, osState.antiFingerprint[key], "Active", "Off", true, async () => {
          applyState(await apiRequest(`/api/fingerprint/${key}/toggle`, { method: "POST" }));
          openApp("shield", true);
        })
      );
    });
    body.appendChild(fBlock);

    const idBlock = el("div", "section-block");
    idBlock.appendChild(el("div", "section-title", "Synthetic Session Identity"));
    idBlock.appendChild(el("div", "kv-line", `ID:  ${osState.devId}`));
    idBlock.appendChild(el("div", "kv-line", `MAC: ${osState.mac}`));
    const rotBtn = el("button", "btn btn-primary btn-block", "Rotate Identity & All Circuits");
    rotBtn.type = "button";
    rotBtn.style.marginTop = "10px";
    rotBtn.onclick = async () => {
      applyState(await apiRequest("/api/identity/rotate", { method: "POST" }));
      openApp("shield", true);
    };
    idBlock.appendChild(rotBtn);
    body.appendChild(idBlock);
  } else if (appId === "mixnet") {
    titleEl.textContent = "Mixnet Router";
    metaEl.textContent = "Isolated";

    const browser = osState.policies.find((p) => p.appId === "anon-browser");
    const topo = el("div", "section-block");
    topo.appendChild(el("div", "section-title", "Active Browser Circuit"));
    topo.appendChild(renderRouteDiagram(browser?.hops || []));
    topo.appendChild(
      makeToggleRow("Cover Traffic Chaffing", "Hides packet burst timing from observers", osState.coverChaffEnabled, "Active", "Off", true, async () => {
        applyState(await apiRequest("/api/net/options", { method: "POST", body: JSON.stringify({ coverChaffEnabled: !osState.coverChaffEnabled }) }));
        openApp("mixnet", true);
      })
    );
    topo.appendChild(
      makeToggleRow("Oblivious DoH DNS", "Decouples IP from queried domains", osState.dnsMode === "ohttp", "OHTTP", "Clearnet", true, async () => {
        applyState(await apiRequest("/api/net/options", { method: "POST", body: JSON.stringify({ dnsMode: osState.dnsMode === "ohttp" ? "clearnet" : "ohttp" }) }));
        openApp("mixnet", true);
      })
    );
    body.appendChild(topo);

    renderCircuitGraphSection(body);

    const pBlock = el("div", "section-block");
    pBlock.appendChild(el("div", "section-title", "Per-App Stream Isolation"));
    for (const p of osState.policies) {
      const row = el("div", "row");
      const info = el("div", "row-label");
      info.append(el("span", "", p.label), el("small", "", `Epoch #${p.circuitEpoch} · ${p.hops.length} hops`));
      const select = el("select");
      select.style.width = "144px";
      Object.entries(MODE_LABELS).forEach(([val, text]) => {
        const opt = el("option", "", text);
        opt.value = val;
        if (val === p.mode) opt.selected = true;
        select.appendChild(opt);
      });
      select.onchange = async () => {
        applyState(await apiRequest("/api/net/policy", { method: "POST", body: JSON.stringify({ appId: p.appId, mode: select.value }) }));
        openApp("mixnet", true);
      };
      row.append(info, select);
      pBlock.appendChild(row);
    }
    body.appendChild(pBlock);

    const auditBtn = el("button", "btn btn-primary btn-block", "Run Full Leak Audit");
    auditBtn.type = "button";
    auditBtn.onclick = async () => {
      await runDesktopAudit();
      openApp("mixnet", true);
    };
    body.appendChild(auditBtn);
  } else if (appId === "radios") {
    titleEl.textContent = "Radio Firewall";
    metaEl.textContent = "RF Guard";
    const block = el("div", "section-block");
    block.appendChild(el("p", "muted-note", "Eliminates the physical tracking blind spot left by GrapheneOS and absent on desktop Tails OS."));
    [
      ["basebandIsolated", "Cellular Baseband Cut", "Blocks modem tower triangulation"],
      ["wifiProbeBlock", "Wi-Fi Probe Suppression", "Stops passive SSID broadcasts"],
      ["bluetoothDisabled", "Bluetooth Radio Kill", "Blocks BLE beacon correlation"],
      ["perApMacRotation", "Per-AP MAC Rotation", "Fresh address on every network"],
      ["nfcDisabled", "NFC Power Cut", "Prevents proximity tapping"],
    ].forEach(([key, label, sub]) => {
      block.appendChild(
        makeToggleRow(label, sub, osState.radios[key], "Shielded", "Exposed", true, async () => {
          applyState(await apiRequest(`/api/radios/${key}/toggle`, { method: "POST" }));
          openApp("radios", true);
        })
      );
    });
    body.appendChild(block);
    renderPacketInspection(body);
  } else if (appId === "sensors") {
    titleEl.textContent = "Hardware Sensors";
    metaEl.textContent = "IIO Live";
    renderHardwareSensorsApp(body);
  } else if (appId === "vault") {
    titleEl.textContent = "Encrypted Vault";
    metaEl.textContent = osState.persona === "decoy" ? "Decoy" : `Key #${osState.vaultMeta.keyGeneration}`;

    const block = el("div", "section-block");
    block.appendChild(
      el(
        "p",
        "muted-note",
        osState.persona === "decoy"
          ? "Duress persona active. Real keys were crypto-shredded and replaced with harmless decoy notes."
          : "Sealed in RAM with a fresh 256-bit AES-GCM key. Key is zero-filled on panic wipe or duress unlock."
      )
    );
    const input = el("textarea");
    input.rows = 6;
    input.style.marginTop = "10px";
    input.placeholder = "Write private ephemeral notes...";
    input.value = osState.vaultNote;
    if (osState.persona === "decoy") input.readOnly = true;
    block.appendChild(input);

    if (osState.vaultMeta.sealed) {
      const ct = el("div", "kv-line", `Ciphertext: ${osState.vaultMeta.ciphertextPreview} (${osState.vaultMeta.bytes} B)`);
      ct.style.marginTop = "8px";
      block.appendChild(ct);
    }

    const row = el("div", "btn-row");
    row.style.marginTop = "10px";
    const saveBtn = el("button", "btn btn-primary", "Seal in RAM");
    saveBtn.type = "button";
    saveBtn.disabled = osState.persona === "decoy";
    saveBtn.onclick = async () => {
      applyState(await apiRequest("/api/vault", { method: "POST", body: JSON.stringify({ note: input.value }) }));
      openApp("vault", true);
    };
    const shredBtn = el("button", "btn btn-danger", "Shred Key");
    shredBtn.type = "button";
    shredBtn.onclick = async () => {
      applyState(await apiRequest("/api/vault/shred", { method: "POST" }));
      openApp("vault", true);
    };
    row.append(saveBtn, shredBtn);
    block.appendChild(row);
    body.appendChild(block);

    const optBlock = el("div", "section-block");
    optBlock.appendChild(
      makeToggleRow("Opt-in Encrypted Persistence", "Keep Vault across soft lock (wiped on Panic/Duress)", osState.persistVaultOptIn, "Opt-In", "RAM-Only", false, async () => {
        applyState(await apiRequest("/api/settings", { method: "POST", body: JSON.stringify({ persistVaultOptIn: !osState.persistVaultOptIn }) }));
        openApp("vault", true);
      })
    );
    body.appendChild(optBlock);
  } else if (appId === "sanitizer") {
    titleEl.textContent = "Sanitizer";
    metaEl.textContent = "Auto MAT2";
    const block = el("div", "section-block");
    block.appendChild(el("p", "muted-note", "Paste a tracking URL or EXIF/HTTP headers to strip identifiers automatically before sharing."));
    const input = el("textarea", "mono");
    input.rows = 6;
    input.style.marginTop = "10px";
    input.value =
      lastSanitizeResult?.raw ||
      "https://example.org/article?utm_source=tracker&fbclid=IwAR9x&ref=home\nEXIF GPSLatitude: 51.5074 N\nUser-Agent: MobileSafari/604\nAuthor: Alice";
    block.appendChild(input);

    const cleanBtn = el("button", "btn btn-primary btn-block", "Strip Trackers & Metadata");
    cleanBtn.type = "button";
    cleanBtn.style.marginTop = "10px";
    cleanBtn.onclick = async () => {
      const res = await apiRequest("/api/sanitize", { method: "POST", body: JSON.stringify({ text: input.value }) });
      lastSanitizeResult = { ...res, raw: input.value };
      applyState(res.status);
      openApp("sanitizer", true);
    };
    block.appendChild(cleanBtn);
    body.appendChild(block);

    if (lastSanitizeResult) {
      const out = el("div", "section-block");
      out.appendChild(el("div", "section-title", `Removed ${lastSanitizeResult.removed.length} item(s)`));
      out.appendChild(el("div", "diff-box", lastSanitizeResult.cleaned || "(empty)"));
      if (lastSanitizeResult.removed.length) {
        const list = el("div", "muted-note", lastSanitizeResult.removed.join(" · "));
        list.style.marginTop = "8px";
        out.appendChild(list);
      }
      body.appendChild(out);
    }
  } else if (appId === "browser") {
    titleEl.textContent = "Anon Browser";
    metaEl.textContent = "Zero Trace";
    const browser = osState.policies.find((p) => p.appId === "anon-browser");

    const block = el("div", "section-block");
    const input = el("input", "text-input");
    input.placeholder = "Paste URL (trackers stripped automatically)...";
    input.value = lastBrowserResult?.raw || "https://duckduckgo.com/?q=privacy&utm_source=ad&fbclid=12345";
    block.appendChild(input);

    const goBtn = el("button", "btn btn-primary btn-block", "Sanitize & Route via Mixnet");
    goBtn.type = "button";
    goBtn.style.marginTop = "10px";
    goBtn.onclick = async () => {
      const res = await apiRequest("/api/sanitize", { method: "POST", body: JSON.stringify({ text: input.value }) });
      lastBrowserResult = { ...res, raw: input.value };
      applyState(res.status);
      openApp("browser", true);
    };
    block.appendChild(goBtn);
    body.appendChild(block);

    const info = el("div", "section-block");
    info.appendChild(el("div", "section-title", `Circuit · ${MODE_LABELS[browser.mode]}`));
    info.appendChild(el("div", "kv-line", browser.hops.join(" → ") || "Egress blocked (offline)"));
    info.appendChild(el("p", "muted-note", "Cookies, cache, history, and WebGL/font variations are normalized and wiped on exit."));
    body.appendChild(info);

    if (lastBrowserResult) {
      const resBlock = el("div", "section-block");
      resBlock.appendChild(el("div", "section-title", "Routed URL (Cleaned)"));
      resBlock.appendChild(el("div", "diff-box", lastBrowserResult.cleaned));
      resBlock.appendChild(el("p", "muted-note", `Stripped ${lastBrowserResult.removed.length} tracking item(s) before egress.`));
      body.appendChild(resBlock);
    }
  } else if (appId === "memory") {
    titleEl.textContent = "Kernel & Memory";
    metaEl.textContent = memTab === "build" ? "OS Build" : "Hardened";

    const mTabs = el("div", "shield-tabs");
    mTabs.setAttribute("role", "tablist");
    [
      ["runtime", "Runtime Hardening"],
      ["build", "OS Build & AVB"],
    ].forEach(([id, label]) => {
      const btn = el("button", `shield-tab-btn${memTab === id ? " active" : ""}`, label);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(memTab === id));
      btn.onclick = () => {
        memTab = id;
        openApp("memory", true);
      };
      mTabs.appendChild(btn);
    });
    body.appendChild(mTabs);

    if (memTab === "build") {
      const noteBlock = el("div", "section-block");
      noteBlock.appendChild(el("div", "section-title", "Target Build Blueprint (Not a Pre-Compiled ROM)"));
      noteBlock.appendChild(
        el(
          "p",
          "muted-note",
          "These real Linux kernel configs, AOSP manifests, and AVB RSA-4096 signing scripts live in os-build/ for compiling on a dedicated Linux workstation. Proprietary vendor blobs must be extracted from the OEM factory image."
        )
      );
      const dlLink = el("a", "btn btn-primary btn-block", "Download Linux AOSP Build Kit (.tar.gz)");
      dlLink.href = "/api/platform/download-build-kit";
      dlLink.setAttribute("download", "callidus-os-build-kit.tar.gz");
      dlLink.style.textAlign = "center";
      dlLink.style.textDecoration = "none";
      dlLink.style.marginTop = "8px";
      noteBlock.appendChild(dlLink);

      const lintBtn = el("button", "btn btn-secondary btn-block", "Run SELinux Policy Lint & Audit");
      lintBtn.type = "button";
      lintBtn.style.marginTop = "8px";
      const lintOut = el("div", "");
      lintOut.style.marginTop = "8px";
      lintBtn.onclick = async () => {
        lintBtn.disabled = true;
        lintBtn.textContent = "Auditing SELinux policy…";
        try {
          const rep = await apiRequest("/api/platform/sepolicy-lint", { method: "POST" });
          clearNode(lintOut);
          const negCaught = (rep.negativeSelfTests || []).filter((t) => t.caught).length;
          const negTotal = (rep.negativeSelfTests || []).length;
          const box = el(
            "div",
            `pq-result-box ${rep.passed ? "verified" : "tampered"}`,
            `SELinux Lint ${rep.passed ? "PASS" : "FAIL"} · ${rep.totalChecks - (rep.checks || []).filter((c) => !c.passed).length}/${rep.totalChecks} checks · ${negCaught}/${negTotal} fault-injection violations caught`
          );
          lintOut.appendChild(box);
        } catch (err) {
          clearNode(lintOut);
          lintOut.appendChild(el("div", "pq-result-box tampered", err.message || "SELinux lint failed"));
        } finally {
          lintBtn.disabled = false;
          lintBtn.textContent = "Run SELinux Policy Lint & Audit";
        }
      };
      noteBlock.append(lintBtn, lintOut);
      body.appendChild(noteBlock);

      const loadWrap = el("div", "");
      body.appendChild(loadWrap);

      const renderBuildContent = (data) => {
        clearNode(loadWrap);
        const targets = data.devices?.targets || [];
        const activeTarget = targets.find((t) => t.codename === selectedBuildTarget) || targets[0];

        const tBlock = el("div", "section-block");
        tBlock.appendChild(el("div", "section-title", "Device Target & Vendor Drivers"));
        const sel = el("select");
        sel.style.width = "100%";
        sel.style.marginBottom = "8px";
        targets.forEach((t) => {
          const opt = el("option", "", `${t.name} (${t.codename}) · ${t.soc}`);
          opt.value = t.codename;
          if (t.codename === selectedBuildTarget) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.onchange = () => {
          selectedBuildTarget = sel.value;
          renderBuildContent(data);
        };
        tBlock.appendChild(sel);

        if (activeTarget) {
          tBlock.appendChild(el("div", "kv-line", `Kernel: ${activeTarget.kernelBranch}`));
          tBlock.appendChild(el("div", "kv-line", `HW MTE: ${activeTarget.hardwareMte ? "Supported" : "N/A"} · StrongBox: ${activeTarget.strongBoxTee ? "Yes" : "No"}`));
          tBlock.appendChild(el("div", "kv-line", `Custom AVB Key: ${activeTarget.customAvbKey ? "Supported" : "No"} · Tool: ${activeTarget.extractionTool}`));
          tBlock.appendChild(el("div", "kv-line", `Vendor Blobs: ${activeTarget.vendorStatus}`));
          const halList = el("div", "diff-box", activeTarget.halChecklist.map((h) => `• ${h}`).join("\n"));
          halList.style.marginTop = "8px";
          tBlock.appendChild(halList);
        }
        loadWrap.appendChild(tBlock);

        const avbBlock = el("div", "section-block");
        avbBlock.appendChild(el("div", "section-title", "Hardware Bootloader Signing (AVB Preview)"));
        const signBtn = el("button", "btn btn-primary btn-block", `Generate Ephemeral RSA-4096 AVB Key (${selectedBuildTarget})`);
        signBtn.type = "button";
        signBtn.onclick = async () => {
          signBtn.disabled = true;
          signBtn.textContent = "Generating RSA-4096 key…";
          try {
            const res = await apiRequest("/api/platform/avb-preview", {
              method: "POST",
              body: JSON.stringify({ codename: selectedBuildTarget }),
            });
            lastAvbPreview = res;
            applyState(res.status);
          } finally {
            renderBuildContent(data);
          }
        };
        avbBlock.appendChild(signBtn);

        if (lastAvbPreview) {
          const out = el(
            "div",
            "diff-box",
            `Algorithm: ${lastAvbPreview.algorithm}\nTarget: ${lastAvbPreview.target} · Slot ${lastAvbPreview.slot} · Rollback ${lastAvbPreview.rollbackIndex}\navb_pkmd SHA-256:\n${lastAvbPreview.avbPkmdSha256}\nvbmeta sig: ${lastAvbPreview.vbmetaSigPreview}\nPrivate key zero-filled & discarded: ${lastAvbPreview.privateKeyDiscarded}`
          );
          out.style.marginTop = "8px";
          avbBlock.appendChild(out);
        }
        loadWrap.appendChild(avbBlock);

        // Browser-Based Fastboot & A/B Slot Manager
        renderFastbootManager(loadWrap, () => renderBuildContent(data));

        const fBlock = el("div", "section-block");
        fBlock.appendChild(el("div", "section-title", "Build Host Source Files"));
        const chipBar = el("div", "cmd-chips");
        chipBar.style.marginBottom = "8px";
        data.files.forEach((f) => {
          const c = el("button", `cmd-chip${f.id === selectedBuildFileId ? " active" : ""}`, f.label);
          c.type = "button";
          if (f.id === selectedBuildFileId) {
            c.style.borderColor = "var(--accent)";
            c.style.color = "var(--accent)";
          }
          c.onclick = () => {
            selectedBuildFileId = f.id;
            renderBuildContent(data);
          };
          chipBar.appendChild(c);
        });
        fBlock.appendChild(chipBar);

        const curFile = data.files.find((f) => f.id === selectedBuildFileId) || data.files[0];
        if (curFile) {
          fBlock.appendChild(el("div", "kv-line", `${curFile.path} · ${curFile.bytes} B`));
          fBlock.appendChild(el("div", "kv-line", `SHA-256: ${curFile.sha256.slice(0, 28)}…`));
          const preview = el("pre", "diff-box", curFile.content);
          preview.style.marginTop = "8px";
          preview.style.maxHeight = "220px";
          preview.style.overflow = "auto";
          preview.style.whiteSpace = "pre";
          preview.style.fontSize = "10px";
          fBlock.appendChild(preview);
        }
        loadWrap.appendChild(fBlock);
      };

      if (cachedPlatformArtifacts) {
        renderBuildContent(cachedPlatformArtifacts);
      } else {
        loadWrap.appendChild(el("p", "muted-note", "Loading os-build blueprints…"));
        apiRequest("/api/platform/artifacts")
          .then((data) => {
            cachedPlatformArtifacts = data;
            if (activeAppId === "memory" && memTab === "build") renderBuildContent(data);
          })
          .catch((err) => {
            clearNode(loadWrap);
            loadWrap.appendChild(el("p", "muted-note", `Could not load build artifacts: ${err.message}`));
          });
      }

      showScreen("appScreen");
      return;
    }

    const mBlock = el("div", "section-block");
    mBlock.appendChild(el("div", "section-title", "Hardened Allocator & Isolation"));
    mBlock.appendChild(el("div", "kv-line", `Boot Attestation: ${osState.attestation}`));
    mBlock.appendChild(el("div", "kv-line", `Active Slot:      ${osState.slot} (${osState.slotDigest})`));
    mBlock.appendChild(el("div", "kv-line", `Quarantined:      ${osState.memQuarantine} zeroed slots`));
    mBlock.appendChild(el("div", "kv-line", `Violations Stop:  ${osState.memBlockedViolations}`));

    const row = el("div", "btn-row");
    row.style.marginTop = "10px";
    const probeBtn = el("button", "btn btn-primary", "Run Exploit Probe");
    probeBtn.type = "button";
    probeBtn.onclick = async () => {
      const res = await apiRequest("/api/mem/probe", { method: "POST" });
      lastProbeResult = res;
      applyState(res.status);
      openApp("memory", true);
    };
    const scrubBtn = el("button", "btn btn-secondary", "Scrub RAM");
    scrubBtn.type = "button";
    scrubBtn.onclick = async () => {
      const res = await apiRequest("/api/mem/scrub", { method: "POST" });
      applyState(res.status);
      openApp("memory", true);
    };
    row.append(probeBtn, scrubBtn);
    mBlock.appendChild(row);
    body.appendChild(mBlock);

    if (lastProbeResult) {
      const pOut = el("div", "section-block");
      pOut.appendChild(el("div", "section-title", "Last Exploit & IPC Probe"));
      pOut.appendChild(
        el(
          "div",
          "diff-box",
          `MTE: ${lastProbeResult.probe.mteResult}\nCanary: ${lastProbeResult.probe.canaryResult}\nIPC vault: ${lastProbeResult.ipc.blockedVault.error}\nIPC baseband: ${lastProbeResult.ipc.blockedBaseband.error}`
        )
      );
      body.appendChild(pOut);
    }

    const fsBlock = el("div", "section-block");
    fsBlock.appendChild(el("div", "section-title", "Immutable A/B Partition Test"));
    const fsRow = el("div", "btn-row");
    const upgBtn = el("button", "btn btn-secondary", `Upgrade v${osState.activeVersion + 1}`);
    upgBtn.type = "button";
    upgBtn.onclick = async () => {
      const res = await apiRequest("/api/fs/upgrade", { method: "POST", body: JSON.stringify({ version: osState.activeVersion + 1 }) });
      lastFsMessage = `Switched atomically to ${res.slot} (v${res.version})`;
      applyState(res.status);
      openApp("memory", true);
    };
    const downBtn = el("button", "btn btn-danger", `Test Rollback v${Math.max(1, osState.activeVersion - 1)}`);
    downBtn.type = "button";
    downBtn.onclick = async () => {
      try {
        await apiRequest("/api/fs/upgrade", { method: "POST", body: JSON.stringify({ version: Math.max(1, osState.activeVersion - 1) }) });
      } catch (err) {
        lastFsMessage = err.message;
        if (err.payload?.status) applyState(err.payload.status);
        openApp("memory", true);
      }
    };
    fsRow.append(upgBtn, downBtn);
    fsBlock.appendChild(fsRow);
    if (lastFsMessage) {
      const msg = el("p", "muted-note", lastFsMessage);
      msg.style.marginTop = "8px";
      fsBlock.appendChild(msg);
    }
    body.appendChild(fsBlock);
  } else if (appId === "terminal") {
    titleEl.textContent = "callidus-ctl";
    metaEl.textContent = "Shell";

    const out = el("div", "terminal-out", "Running diagnostics...");
    const chips = el("div", "cmd-chips");
    const runCmd = async (cmd) => {
      const res = await apiRequest("/api/cli/run", { method: "POST", body: JSON.stringify({ command: cmd }) });
      applyState(res.status);
      out.textContent = res.output;
    };

    ["status", "kernel", "audit", "rotate", "probe-ipc", "probe-mem", "compare", "help"].forEach((cmd) => {
      const btn = el("button", "cmd-chip", cmd);
      btn.type = "button";
      btn.onclick = () => runCmd(cmd);
      chips.appendChild(btn);
    });

    body.append(out, chips);
    runCmd("status");
  } else if (appId === "settings") {
    renderSettingsApp(body, titleEl, metaEl);
  } else if (appId === "passwords") {
    renderPasswordsApp(body, titleEl, metaEl);
  }

  showScreen("appScreen");
}

async function runDesktopAudit() {
  const res = await apiRequest("/api/net/leak-test", { method: "POST" });
  currentAudit = res.checks;
  currentTab = "audit";
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === "audit";
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  applyState(res.status);
}

function triggerBoot3D() {
  if (typeof window.playCallidusBoot3D === "function") {
    window.playCallidusBoot3D({
      onDone: () => {
        // Reveal already transitioned to lock screen or current screen cleanly
      },
    });
    return true;
  }
  return false;
}

// Navigation & System Overlays
document.getElementById("backHomeBtn").onclick = () => {
  settingsView = "main";
  showScreen("homeScreen");
};

document.getElementById("homeBar").onclick = () => {
  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  closeEdgePanel();
  if (document.getElementById("lockScreen").classList.contains("active")) return;
  showScreen("homeScreen");
};

document.getElementById("openPrivacyCard").onclick = () => openApp("shield");
document.getElementById("briefManageBtn").onclick = (ev) => {
  ev.stopPropagation();
  openApp("shield");
};

document.getElementById("homeFinderBtn").onclick = () => {
  finderQuery = "";
  const input = document.getElementById("finderSearchInput");
  input.value = "";
  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.remove("hidden");
  renderFinderResults();
  setTimeout(() => input.focus(), 40);
};

document.getElementById("closeFinderBtn").onclick = () => {
  document.getElementById("finderOverlay").classList.add("hidden");
};
document.getElementById("finderSearchInput").addEventListener("input", (e) => {
  finderQuery = e.target.value;
  renderFinderResults();
});

document.getElementById("openDrawerBtn").onclick = () => {
  drawerQuery = "";
  document.getElementById("drawerSearchInput").value = "";
  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.remove("hidden");
  renderDrawerGrid();
};
document.getElementById("closeDrawerBtn").onclick = () => {
  document.getElementById("drawerOverlay").classList.add("hidden");
};
document.getElementById("drawerSearchInput").addEventListener("input", (e) => {
  drawerQuery = e.target.value;
  renderDrawerGrid();
});

// Add Android filter tab dynamically if not present
(function initDrawerFilterTabs() {
  const tabs = document.getElementById("drawerFilterTabs");
  if (!tabs) return;
  if (!tabs.querySelector('[data-cat="android"]')) {
    const aTab = el("button", "mini-tab-btn", "Android");
    aTab.type = "button";
    aTab.dataset.cat = "android";
    tabs.appendChild(aTab);
  }
  tabs.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    drawerCat = btn.dataset.cat;
    tabs.querySelectorAll(".mini-tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderDrawerGrid();
  });
})();

// Edge Panel (Spring-Physics & Fluid Blur Controller)
function closeEdgePanel() {
  if (window.callidusEdgePanel) {
    if (window.callidusEdgePanel.isOpen()) window.callidusEdgePanel.close(-1.6);
    return;
  }
  const panel = document.getElementById("edgePanel");
  const scrim = document.getElementById("edgeScrim");
  panel?.classList.remove("open");
  panel?.classList.add("hidden");
  scrim?.classList.remove("open");
  scrim?.classList.add("hidden");
}

function toggleEdgePanel() {
  if (window.callidusEdgePanel) {
    const willOpen = !window.callidusEdgePanel.isOpen();
    triggerHaptic(willOpen ? 10 : 6);
    window.callidusEdgePanel.toggle();
    return;
  }
  const panel = document.getElementById("edgePanel");
  const open = panel.classList.contains("hidden");
  if (open) renderEdgePanel();
  panel.classList.toggle("hidden", !open);
  panel.classList.toggle("open", open);
}

document.getElementById("edgeHandle").onclick = () => {
  if (window.callidusEdgePanel?.consumeHandleClickSuppress?.()) return;
  toggleEdgePanel();
};
document.getElementById("closeEdgeBtn").onclick = () => {
  triggerHaptic(6);
  closeEdgePanel();
};

// Split Notifications & Quick Panel
function toggleShade(forceOpen, tab) {
  const shade = document.getElementById("shadeOverlay");
  if (tab) shadeTab = tab;
  const shouldOpen = forceOpen !== undefined ? forceOpen : shade.classList.contains("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  closeEdgePanel();
  shade.classList.toggle("hidden", !shouldOpen);
  if (shouldOpen) renderShade();
}

document.getElementById("statusNotifTrigger").onclick = () => toggleShade(true, "notifs");
document.getElementById("statusBarBtn").onclick = () => toggleShade(true, "quick");
document.getElementById("openShadeNavBtn").onclick = () => toggleShade(undefined, "quick");
document.getElementById("closeShadeBtn").onclick = () => toggleShade(false);
document.getElementById("shadeTabNotifs").onclick = () => {
  shadeTab = "notifs";
  renderShade();
};
document.getElementById("shadeTabQuick").onclick = () => {
  shadeTab = "quick";
  renderShade();
};
document.getElementById("shadeCustomizeBtn").onclick = () => {
  shadeCustomOpen = !shadeCustomOpen;
  renderShadeCustomizeBar();
};
document.getElementById("shadeDarkBtn").onclick = () => {
  prefs.themeLight = !prefs.themeLight;
  savePrefs();
  applyUiPrefs();
};
document.getElementById("shadeBatteryBtn").onclick = async () => {
  const cur = Boolean(osState?.phone?.quickToggles?.batterySaver);
  triggerHaptic(10);
  applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ batterySaver: !cur }) }));
};

document.getElementById("clearNotifsBtn").onclick = async () => {
  const cards = document.querySelectorAll("#notifsList .notif-group-card");
  if (cards.length) {
    triggerHaptic(10);
    cards.forEach((c) => c.classList.add("sweeping"));
    await new Promise((r) => setTimeout(r, 180));
  }
  applyState(await apiRequest("/api/phone/notifications/clear", { method: "POST" }));
};
function bindSliderGlow(sliderId, cardId) {
  const slider = document.getElementById(sliderId);
  const card = document.getElementById(cardId);
  if (!slider || !card) return;
  const on = () => card.classList.add("glowing");
  const off = () => card.classList.remove("glowing");
  slider.addEventListener("pointerdown", on);
  slider.addEventListener("pointerup", off);
  slider.addEventListener("pointercancel", off);
  slider.addEventListener("change", off);
}
bindSliderGlow("brightnessSlider", "brightnessCard");
bindSliderGlow("volumeSlider", "volumeCard");
document.getElementById("brightnessSlider").oninput = async (e) => {
  const brightness = Number(e.target.value);
  document.getElementById("brightnessCard")?.classList.add("glowing");
  document.getElementById("brightnessVal").textContent = `${brightness}%`;
  document.getElementById("brightnessOverlay").style.opacity = String((100 - brightness) * 0.0065);
  await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ brightness }) });
};
document.getElementById("volumeSlider").oninput = async (e) => {
  const volume = Number(e.target.value);
  document.getElementById("volumeCard")?.classList.add("glowing");
  document.getElementById("volumeVal").textContent = `${volume}%`;
  await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ volume }) });
};

// Recents
document.getElementById("openRecentsBtn").onclick = () => {
  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  const rec = document.getElementById("recentsOverlay");
  const willOpen = rec.classList.contains("hidden");
  rec.classList.toggle("hidden", !willOpen);
  if (willOpen) renderRecents();
};
document.getElementById("closeRecentsBtn").onclick = () => {
  document.getElementById("recentsOverlay").classList.add("hidden");
};
document.getElementById("recentsCloseAllBtn").onclick = async () => {
  const cards = document.querySelectorAll("#recentsList .recent-deck-card");
  if (cards.length) {
    triggerHaptic(12);
    cards.forEach((c) => c.classList.add("scrubbing"));
    await new Promise((r) => setTimeout(r, 210));
  }
  recentApps = [];
  recentScrubIndex = 0;
  applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
  renderRecents();
  document.getElementById("recentsOverlay").classList.add("hidden");
  if (!document.getElementById("lockScreen").classList.contains("active")) {
    showScreen("homeScreen");
  }
};

// App Lock Modal (Parity with Lock Screen: 2468 Unlock / 9110 Duress Decoy)
document.getElementById("appLockCancelBtn").onclick = () => {
  pendingUnlockAppId = null;
  document.getElementById("appLockOverlay").classList.add("hidden");
};
document.getElementById("appLockPinSubmit").onclick = async () => {
  const input = document.getElementById("appLockPinInput");
  const errEl = document.getElementById("appLockError");
  const submitBtn = document.getElementById("appLockPinSubmit");
  const val = input.value.trim();
  submitBtn.disabled = true;
  try {
    const res = await apiRequest("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ pin: val }),
    });
    errEl.classList.add("hidden");
    triggerHaptic([12, 20, 14]);
    const id = pendingUnlockAppId;
    pendingUnlockAppId = null;
    applyState(res.status);
    await new Promise((r) => setTimeout(r, 180));
    document.getElementById("appLockOverlay").classList.add("hidden");
    if (res.status?.persona === "decoy" || val === "9110") {
      showScreen("homeScreen");
    } else if (id) {
      openApp(id, true);
    }
  } catch {
    triggerHaptic([28, 30, 28]);
    pulseFeedback(document.querySelector("#appLockOverlay .applock-sheet"), "haptic-err");
    errEl.classList.remove("hidden");
    errEl.textContent = "Invalid PIN · Try 2468 (Unlock) or 9110 (Duress)";
    input.value = "";
  } finally {
    submitBtn.disabled = false;
  }
};
document.getElementById("appLockBioBtn").onclick = (e) => {
  triggerHaptic([12, 24, 18]);
  spawnRipple(e.currentTarget, e, "light-ink");
  const id = pendingUnlockAppId;
  pendingUnlockAppId = null;
  setTimeout(() => {
    document.getElementById("appLockOverlay").classList.add("hidden");
    if (id) openApp(id, true);
  }, 200);
};

// Now Bar & Lock Screen Corner Shortcuts
document.getElementById("nowBarMainBtn").onclick = () => {
  triggerHaptic(8);
  const sheet = document.getElementById("nowBarExpandSheet");
  if (!sheet) {
    nowBarMode = (nowBarMode + 1) % 3;
    updateNowBar();
    return;
  }
  const willOpen = sheet.classList.contains("hidden");
  sheet.classList.toggle("hidden", !willOpen);
  if (willOpen) renderNowBarExpandSheet();
};
const nowBarExpandCloseBtn = document.getElementById("nowBarExpandCloseBtn");
if (nowBarExpandCloseBtn) {
  nowBarExpandCloseBtn.onclick = () => {
    document.getElementById("nowBarExpandSheet")?.classList.add("hidden");
  };
}
document.getElementById("nowBarActionBtn").onclick = () => {
  if (nowBarMode === 1 && typeof window.controlCallidusMedia === "function") {
    window.controlCallidusMedia("toggle");
  } else {
    nowBarMode = (nowBarMode + 1) % 3;
  }
  updateNowBar();
};
document.getElementById("lockShortcutTorch").onclick = async (e) => {
  triggerHaptic(10);
  spawnRipple(e.currentTarget, e);
  const cur = Boolean(osState?.phone?.quickToggles?.torch);
  applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ torch: !cur }) }));
};
document.getElementById("lockShortcutCam").onclick = (e) => {
  triggerHaptic(10);
  spawnRipple(e.currentTarget, e);
  const prompt = document.getElementById("pinPrompt");
  if (!osState?.sensors?.camera) {
    prompt.classList.add("error");
    prompt.textContent = "Camera blocked by hardware kill-switch · unlock to enable";
  } else {
    prompt.classList.remove("error");
    prompt.classList.add("ok");
    prompt.textContent = "Camera armed · authenticate to launch";
  }
};

// Desktop Workbench Controls
document.getElementById("toggleThemeBtn").onclick = () => {
  prefs.themeLight = !prefs.themeLight;
  savePrefs();
  applyUiPrefs();
};
document.getElementById("replayBootBtn").onclick = () => {
  triggerBoot3D();
};
document.getElementById("desktopAuditBtn").onclick = runDesktopAudit;

document.getElementById("panicWipeBtn").onclick = async () => {
  applyState(await apiRequest("/api/panic-wipe", { method: "POST", body: JSON.stringify({ reason: "panic" }) }));
  recentApps = [];
  currentPin = "";
  renderPinDots();
  showScreen("lockScreen");
  triggerBoot3D();
};

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.onclick = () => {
    currentTab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    renderWorkbench();
  };
});

// Lock Screen PIN, Biometric & Hardware Key with Haptic + Ripples
document.getElementById("pinPad").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.digit !== undefined) {
    if (currentPin.length < 4) {
      currentPin += btn.dataset.digit;
      renderPinDots();
      if (currentPin.length === 4) submitPin(currentPin);
    }
  } else if (btn.dataset.action === "clear") {
    currentPin = "";
    renderPinDots();
  } else if (btn.dataset.action === "quick") {
    submitPin(currentPin.length === 4 ? currentPin : "quick");
  }
});

function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore when vibration API is restricted
  }
}

function spawnRipple(target, event, variant = "") {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2.15;
  const hasPointer = event && typeof event.clientX === "number" && (event.clientX !== 0 || event.clientY !== 0);
  const cx = hasPointer ? event.clientX - rect.left : rect.width / 2;
  const cy = hasPointer ? event.clientY - rect.top : rect.height / 2;

  const wave = document.createElement("span");
  wave.className = `lock-ripple${variant ? ` ${variant}` : ""}`;
  wave.style.width = `${size}px`;
  wave.style.height = `${size}px`;
  wave.style.left = `${cx - size / 2}px`;
  wave.style.top = `${cy - size / 2}px`;
  target.appendChild(wave);
  wave.addEventListener("animationend", () => wave.remove(), { once: true });
}

function pulseFeedback(target, className) {
  if (!target) return;
  target.classList.remove(className);
  void target.offsetWidth;
  target.classList.add(className);
  target.addEventListener("animationend", () => target.classList.remove(className), { once: true });
}

function resetLockUi() {
  const prompt = document.getElementById("pinPrompt");
  const hwPanel = document.getElementById("hwKeyPanel");
  const altRow = document.getElementById("altUnlockRow");
  const bioBtn = document.getElementById("bioUnlockBtn");
  pendingHwChallenge = "";
  hwPanel.classList.add("hidden");
  hwPanel.classList.remove("ready");
  altRow.classList.remove("hidden");
  bioBtn.classList.remove("verifying");
  bioBtn.querySelector("span").textContent = "Biometric";
  prompt.classList.remove("error", "ok");
  prompt.textContent = "Enter PIN · 2468 Unlock · 9110 Duress Decoy";
}

document.getElementById("bioUnlockBtn").onclick = async (e) => {
  const bioBtn = document.getElementById("bioUnlockBtn");
  const prompt = document.getElementById("pinPrompt");
  triggerHaptic(10);
  spawnRipple(bioBtn, e);
  bioBtn.disabled = true;
  bioBtn.classList.add("verifying");
  bioBtn.querySelector("span").textContent = "Scanning…";
  prompt.classList.remove("error");
  prompt.classList.add("ok");
  prompt.textContent = "Verifying local enclave biometric…";

  await new Promise((r) => setTimeout(r, 420));
  try {
    const res = await apiRequest("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ method: "biometric" }),
    });
    triggerHaptic([14, 28, 22]);
    pulseFeedback(bioBtn, "haptic-ok");
    bioBtn.querySelector("span").textContent = "Verified";
    prompt.textContent = "Biometric confirmed";
    await new Promise((r) => setTimeout(r, 180));
    currentPin = "";
    renderPinDots();
    resetLockUi();
    applyState(res.status);
    showScreen("homeScreen");
  } catch (err) {
    triggerHaptic([28, 30, 28]);
    spawnRipple(bioBtn, e, "err");
    pulseFeedback(bioBtn, "haptic-err");
    bioBtn.classList.remove("verifying");
    bioBtn.querySelector("span").textContent = "Biometric";
    prompt.classList.remove("ok");
    prompt.classList.add("error");
    prompt.textContent = err.message || "Biometric check failed";
  } finally {
    bioBtn.disabled = false;
  }
};

document.getElementById("hwKeyStartBtn").onclick = async (e) => {
  const startBtn = document.getElementById("hwKeyStartBtn");
  const prompt = document.getElementById("pinPrompt");
  const hwPanel = document.getElementById("hwKeyPanel");
  const altRow = document.getElementById("altUnlockRow");
  const nonceEl = document.getElementById("hwKeyNonce");
  triggerHaptic(10);
  spawnRipple(startBtn, e);
  try {
    const data = await apiRequest("/api/auth/challenge", { method: "POST" });
    pendingHwChallenge = data.challenge;
    nonceEl.textContent = `Nonce: ${data.challenge.slice(0, 12)}…${data.challenge.slice(-6)}`;
    triggerHaptic([12, 30, 12]);
    await new Promise((r) => setTimeout(r, 110));
    altRow.classList.add("hidden");
    hwPanel.classList.remove("hidden");
    hwPanel.classList.add("ready");
    spawnRipple(hwPanel);
    prompt.classList.remove("error");
    prompt.classList.add("ok");
    prompt.textContent = "Hardware key challenge issued";
  } catch {
    triggerHaptic([28, 30, 28]);
    pulseFeedback(startBtn, "haptic-err");
    prompt.classList.add("error");
    prompt.textContent = "Could not start security key challenge";
  }
};

document.getElementById("hwKeyCancelBtn").onclick = (e) => {
  triggerHaptic(8);
  spawnRipple(e.currentTarget, e);
  setTimeout(() => resetLockUi(), 90);
};

document.getElementById("hwKeyConfirmBtn").onclick = async (e) => {
  const confirmBtn = document.getElementById("hwKeyConfirmBtn");
  const hwPanel = document.getElementById("hwKeyPanel");
  const prompt = document.getElementById("pinPrompt");
  const challenge = pendingHwChallenge;
  triggerHaptic(12);
  spawnRipple(confirmBtn, e, "light-ink");
  confirmBtn.disabled = true;
  try {
    const res = await apiRequest("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ method: "hwkey", challenge }),
    });
    triggerHaptic([14, 28, 22]);
    pulseFeedback(confirmBtn, "haptic-ok");
    spawnRipple(hwPanel);
    prompt.textContent = "Security key confirmed";
    await new Promise((r) => setTimeout(r, 180));
    currentPin = "";
    renderPinDots();
    resetLockUi();
    applyState(res.status);
    showScreen("homeScreen");
  } catch (err) {
    triggerHaptic([28, 30, 28]);
    pulseFeedback(hwPanel, "haptic-err");
    await new Promise((r) => setTimeout(r, 220));
    resetLockUi();
    prompt.classList.add("error");
    prompt.textContent = err.message || "Security key assertion failed";
  } finally {
    confirmBtn.disabled = false;
  }
};

// Startup
applyUiPrefs();
renderHomePagerAndGrid();
updateClock();
setInterval(updateClock, 15000);
setInterval(() => {
  pollTick += 1;
  if (osState?.phone?.quickToggles?.batterySaver && pollTick % 3 !== 0) {
    return;
  }
  updateNetSpeed();
  updateNowBar();
}, 2500);

apiRequest("/api/status").then(applyState);

function tryStartBoot() {
  if (bootStarted) return;
  if (triggerBoot3D()) {
    bootStarted = true;
  } else {
    setTimeout(() => {
      if (!bootStarted && triggerBoot3D()) {
        bootStarted = true;
      } else if (!bootStarted) {
        const overlay = document.getElementById("bootOverlay");
        if (overlay) overlay.classList.add("done");
      }
    }, 350);
  }
}

if (typeof window.initCallidusGestures === "function") {
  window.initCallidusGestures({
    onBeforeEdgeOpen: () => renderEdgePanel(),
    openShade: (tab) => toggleShade(true, tab),
    switchShadeTab: (tab) => {
      shadeTab = tab;
      renderShade();
    },
    openRecents: () => {
      document.getElementById("shadeOverlay").classList.add("hidden");
      document.getElementById("drawerOverlay").classList.add("hidden");
      document.getElementById("finderOverlay").classList.add("hidden");
      closeEdgePanel();
      document.getElementById("nowBarExpandSheet")?.classList.add("hidden");
      const rec = document.getElementById("recentsOverlay");
      rec.classList.remove("hidden");
      renderRecents();
    },
    goHome: () => {
      document.getElementById("shadeOverlay").classList.add("hidden");
      document.getElementById("recentsOverlay").classList.add("hidden");
      document.getElementById("drawerOverlay").classList.add("hidden");
      document.getElementById("finderOverlay").classList.add("hidden");
      closeEdgePanel();
      document.getElementById("nowBarExpandSheet")?.classList.add("hidden");
      if (!document.getElementById("lockScreen").classList.contains("active")) {
        showScreen("homeScreen");
      }
    },
    scrubRecent: (dir) => {
      if (!recentApps.length) return;
      recentScrubIndex = (recentScrubIndex + dir + recentApps.length) % recentApps.length;
      const targetId = recentApps[recentScrubIndex];
      if (targetId) openApp(targetId, false);
    },
    haptic: (pattern) => triggerHaptic(pattern),
  });
}

window.addEventListener("load", tryStartBoot);

// -------------------------------------------------------------
// Progressive Web App (PWA): Service Worker, Install Prompt & Offline Status
// -------------------------------------------------------------
(function initPwaSupport() {
  const installBtn = document.getElementById("installAppBtn");
  const iosModal = document.getElementById("iosInstallModal");
  const iosBody = document.getElementById("iosInstallBody");
  const closeIosBtn = document.getElementById("closeIosInstallBtn");
  const offlineBanner = document.getElementById("offlineBanner");

  let deferredInstallPrompt = null;
  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent || "");

  function syncInstallButton() {
    if (!installBtn) return;
    if (isStandalone()) {
      installBtn.classList.add("hidden");
    } else {
      installBtn.classList.remove("hidden");
      installBtn.textContent = deferredInstallPrompt ? "Install App" : isIos ? "Install on iOS" : "Install / Build Kit";
    }
  }

  function syncOfflineBanner() {
    if (!offlineBanner) return;
    offlineBanner.classList.toggle("hidden", navigator.onLine);
  }

  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    syncInstallButton();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    syncInstallButton();
  });

  window.addEventListener("online", syncOfflineBanner);
  window.addEventListener("offline", syncOfflineBanner);

  if (installBtn) {
    installBtn.onclick = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === "accepted") {
          deferredInstallPrompt = null;
        }
        syncInstallButton();
        return;
      }
      if (iosBody) {
        iosBody.textContent = isIos
          ? "To install on iPhone or iPad, tap Share in Safari, then select Add to Home Screen."
          : "To install as a standalone app, use your browser menu → Install Callidus OS (or Add to Home Screen on Android).";
      }
      if (iosModal) iosModal.classList.remove("hidden");
    };
  }

  if (closeIosBtn && iosModal) {
    closeIosBtn.onclick = () => iosModal.classList.add("hidden");
    iosModal.onclick = (ev) => {
      if (ev.target === iosModal) iosModal.classList.add("hidden");
    };
  }

  syncInstallButton();
  syncOfflineBanner();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignore SW registration failures inside restricted preview iframes
      });
    });
  }
})();

