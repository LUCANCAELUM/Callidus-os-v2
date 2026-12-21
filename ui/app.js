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
      { id: "vault", label: "Vault", cat: "privacy" },
      { id: "sanitizer", label: "Sanitizer", cat: "privacy" },
      { id: "memory", label: "Memory", cat: "privacy" },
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

const PREFS_KEY = "callidus_oneui9_prefs_v1";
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
    document.getElementById("edgePanel").classList.add("hidden");
  }

  const speedEl = document.getElementById("statusNetSpeed");
  if (speedEl) speedEl.classList.toggle("hidden", !prefs.showNetSpeed);

  const slidersWrap = document.getElementById("shadeSlidersWrap");
  if (slidersWrap) slidersWrap.classList.toggle("expanded", Boolean(prefs.quickExpandedSliders));

  const darkBtn = document.getElementById("shadeDarkBtn");
  if (darkBtn) darkBtn.classList.toggle("hidden", !prefs.quickShowDarkStandalone);

  const mediaCard = document.getElementById("shadeMediaCard");
  if (mediaCard) mediaCard.classList.toggle("compact", Boolean(prefs.quickCompactMedia));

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
    if (batLevel) batLevel.textContent = qt.batterySaver ? "98% · Saver" : "98%";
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
    tile.append(buildAppIconBox(meta), el("span", "", meta.label));
    tile.onclick = () => {
      document.getElementById("edgePanel").classList.add("hidden");
      openApp(id);
    };
    appsList.appendChild(tile);
  });

  const qt = osState?.phone?.quickToggles || { torch: false };
  const tools = [
    ["Rotate ID & Circuits", "", async () => {
      applyState(await apiRequest("/api/identity/rotate", { method: "POST" }));
      document.getElementById("edgePanel").classList.add("hidden");
    }],
    [qt.torch ? "Turn Off Torch" : "Flashlight On", "", async () => {
      applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ torch: !qt.torch }) }));
    }],
    [qt.batterySaver ? "Battery Saver: On" : "Battery Saver: Off", "", async () => {
      applyState(await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ batterySaver: !qt.batterySaver }) }));
    }],
    ["Scrub RAM Now", "", async () => {
      applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
      document.getElementById("edgePanel").classList.add("hidden");
    }],
    ["Replay 3D Boot", "", () => {
      document.getElementById("edgePanel").classList.add("hidden");
      triggerBoot3D();
    }],
    ["Lock & Wipe Session", "danger", async () => {
      document.getElementById("edgePanel").classList.add("hidden");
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

  // 8 Round One UI 9 Tiles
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

  // Notifications List
  const notifs = document.getElementById("shadeNotifs");
  clearNode(notifs);
  const items = osState.phone?.notifications || [];
  if (!items.length) {
    notifs.appendChild(el("p", "muted-note", "All caught up."));
    return;
  }
  items.forEach((n) => {
    const card = el("div", "notif-card");
    const copy = el("div");
    copy.append(el("strong", "", `${n.app} · ${n.time}`), el("span", "", n.title));
    const dis = el("button", "deny-link", "Dismiss");
    dis.type = "button";
    dis.style.color = "var(--muted)";
    dis.onclick = async () => {
      applyState(await apiRequest(`/api/phone/notifications/${n.id}/dismiss`, { method: "POST" }));
    };
    card.append(copy, dis);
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
  clearNode(list);
  if (!recentApps.length) {
    list.appendChild(el("p", "muted-note", "No apps running in memory."));
    return;
  }
  recentApps.forEach((id) => {
    const card = el("div", "recent-card");
    const openBtn = el("button", "recent-open");
    openBtn.type = "button";
    const meta = getAllSearchableApps().find((a) => a.id === id) || { id, label: getAppDisplayLabel(id) };
    openBtn.append(buildAppIconBox(meta), el("span", "", getAppDisplayLabel(id)));
    openBtn.onclick = () => {
      document.getElementById("recentsOverlay").classList.add("hidden");
      openApp(id);
    };
    const closeBtn = el("button", "deny-link", "Close");
    closeBtn.type = "button";
    closeBtn.onclick = () => {
      recentApps = recentApps.filter((x) => x !== id);
      renderRecents();
    };
    card.append(openBtn, closeBtn);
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
    const menuBlock = el("div", "section-block");
    const items = [
      ["Display & Wallpaper", "Theme, clock style, grid, nav bar, speed", "display", "weather"],
      ["Lock Screen & Security", "Amnesic RAM, metadata strip, dead-man", "security", "vault"],
      ["Privacy & App Lock", "Lock/hide apps & global sensor shield", "applock", "shield"],
      ["Play Store & APK", "Sandboxed GMS & APK sideloading", "play", "playstore"],
      ["Connections & RF", "Baseband firewall & mixnet routing", "connections", "radios"],
      ["Device Care", "RAM quarantine, slot health & audit", "care", "memory"],
      ["Linux Kernel Config", "CPU governor, LSM hooks & sysctl flags", "kernel", "terminal"],
      ["About Callidus OS", "Attestation digest & 3D boot reveal", "about", "settings"],
    ];

    items.forEach(([label, sub, view, iconKey]) => {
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
    body.appendChild(menuBlock);
    return;
  }

  if (settingsView === "display") {
    titleEl.textContent = "Display";
    const block = el("div", "section-block");
    block.appendChild(
      makeToggleRow("Theme Appearance", "One UI 9 silk-glass light / dark", !prefs.themeLight, "Dark", "Light", true, () => {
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

    const clockRow = el("div", "row");
    const cLabel = el("div", "row-label");
    cLabel.append(el("span", "", "Lock Clock Style"), el("small", "", "Adaptive One UI 9 typography"));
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

  if (settingsView === "kernel") {
    titleEl.textContent = "Linux Kernel";
    const kc = osState.kernelConfig;
    if (!kc) {
      body.appendChild(el("p", "muted-note", "Kernel configuration unavailable."));
      return;
    }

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
    block.appendChild(el("div", "kv-line", `Edition: Callidus OS v${osState.version} · One UI 9`));
    block.appendChild(el("div", "kv-line", `Attestation: ${osState.attestation}`));
    block.appendChild(el("div", "kv-line", `Active Partition: ${osState.slot} · Read-Only`));
    block.appendChild(el("p", "muted-note", "Interactive architecture simulator demonstrating hardened security, sandboxed Android compatibility, and One UI 9 ergonomics."));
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

function openApp(appId, bypassLock = false) {
  if (!osState) return;
  if (!bypassLock && prefs.lockedApps.includes(appId) && activeAppId !== appId) {
    promptAppLock(appId);
    return;
  }

  document.getElementById("shadeOverlay").classList.add("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  document.getElementById("edgePanel").classList.add("hidden");

  activeAppId = appId;
  recentApps = [appId, ...recentApps.filter((x) => x !== appId)].slice(0, 8);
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
  document.getElementById("edgePanel").classList.add("hidden");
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

// Edge Panel
document.getElementById("edgeHandle").onclick = () => {
  const panel = document.getElementById("edgePanel");
  const open = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !open);
  if (open) renderEdgePanel();
};
document.getElementById("closeEdgeBtn").onclick = () => {
  document.getElementById("edgePanel").classList.add("hidden");
};

// Split Notifications & Quick Panel
function toggleShade(forceOpen, tab) {
  const shade = document.getElementById("shadeOverlay");
  if (tab) shadeTab = tab;
  const shouldOpen = forceOpen !== undefined ? forceOpen : shade.classList.contains("hidden");
  document.getElementById("recentsOverlay").classList.add("hidden");
  document.getElementById("drawerOverlay").classList.add("hidden");
  document.getElementById("finderOverlay").classList.add("hidden");
  document.getElementById("edgePanel").classList.add("hidden");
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
  applyState(await apiRequest("/api/phone/notifications/clear", { method: "POST" }));
};
document.getElementById("brightnessSlider").oninput = async (e) => {
  const brightness = Number(e.target.value);
  document.getElementById("brightnessVal").textContent = `${brightness}%`;
  document.getElementById("brightnessOverlay").style.opacity = String((100 - brightness) * 0.0065);
  await apiRequest("/api/phone/quick", { method: "POST", body: JSON.stringify({ brightness }) });
};
document.getElementById("volumeSlider").oninput = async (e) => {
  const volume = Number(e.target.value);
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
  recentApps = [];
  applyState(await apiRequest("/api/mem/scrub", { method: "POST" }));
  renderRecents();
  document.getElementById("recentsOverlay").classList.add("hidden");
  if (!document.getElementById("lockScreen").classList.contains("active")) {
    showScreen("homeScreen");
  }
};

// App Lock Modal
document.getElementById("appLockCancelBtn").onclick = () => {
  pendingUnlockAppId = null;
  document.getElementById("appLockOverlay").classList.add("hidden");
};
document.getElementById("appLockPinSubmit").onclick = () => {
  const val = document.getElementById("appLockPinInput").value.trim();
  if (val === "2468") {
    const id = pendingUnlockAppId;
    pendingUnlockAppId = null;
    document.getElementById("appLockOverlay").classList.add("hidden");
    if (id) openApp(id, true);
  } else {
    triggerHaptic([24, 24, 24]);
    document.getElementById("appLockError").classList.remove("hidden");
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
  nowBarMode = (nowBarMode + 1) % 3;
  updateNowBar();
};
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

window.addEventListener("load", tryStartBoot);
