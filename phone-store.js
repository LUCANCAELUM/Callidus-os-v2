import crypto from "node:crypto";

const WEATHER_CITIES = {
  zurich: { city: "Zurich, CH", tempC: 7, condition: "Clear", highC: 10, lowC: 2, humidity: 58, windKmh: 9, hourly: [6, 7, 9, 10, 8, 5] },
  reykjavik: { city: "Reykjavik, IS", tempC: 1, condition: "Windy", highC: 3, lowC: -2, humidity: 74, windKmh: 28, hourly: [0, 1, 2, 3, 1, -1] },
  tokyo: { city: "Tokyo, JP", tempC: 12, condition: "Partly Cloudy", highC: 14, lowC: 7, humidity: 52, windKmh: 11, hourly: [9, 11, 13, 14, 12, 9] },
  london: { city: "London, UK", tempC: 9, condition: "Light Rain", highC: 11, lowC: 6, humidity: 81, windKmh: 16, hourly: [8, 9, 10, 11, 9, 8] },
  newyork: { city: "New York, US", tempC: 4, condition: "Crisp", highC: 6, lowC: -1, humidity: 49, windKmh: 14, hourly: [1, 3, 5, 6, 4, 2] },
};

const STORE_CATALOG = [
  { id: "org.briar", name: "Briar Mesh", category: "Messaging", size: "18 MB", trackerFree: true, installed: true, summary: "Peer-to-peer encrypted mesh messaging" },
  { id: "org.organicmaps", name: "Organic Maps", category: "Navigation", size: "62 MB", trackerFree: true, installed: true, summary: "Offline vector maps with zero telemetry" },
  { id: "org.keepassdx", name: "KeePassDX", category: "Security", size: "11 MB", trackerFree: true, installed: false, summary: "Local offline password vault" },
  { id: "org.newpipe", name: "LibreTube", category: "Media", size: "14 MB", trackerFree: true, installed: false, summary: "Proxied video player without tracking" },
  { id: "org.koreader", name: "KOReader", category: "Reading", size: "24 MB", trackerFree: true, installed: false, summary: "Offline EPUB and PDF reader" },
  { id: "org.syncthing", name: "Syncthing", category: "Sync", size: "21 MB", trackerFree: true, installed: false, summary: "End-to-end encrypted local file sync" },
];

const PLAY_STORE_CATALOG = [
  { id: "org.thoughtcrime.securesms", name: "Signal", developer: "Signal Foundation", category: "Messaging", version: "7.28.4", size: "58 MB", rating: "4.6", trackers: 0, permissions: ["camera", "mic", "net"], color: "#2c6bed", summary: "End-to-end encrypted messaging & voice calls", sampleContent: { kind: "chat", items: ["Maya: Verified your safety number!", "Dev Group: Build 7.28 looks crisp."] } },
  { id: "com.whatsapp", name: "WhatsApp", developer: "Meta Platforms", category: "Messaging", version: "2.26.4", size: "64 MB", rating: "4.3", trackers: 4, permissions: ["camera", "mic", "location", "net"], color: "#16a34a", summary: "Everyday cross-platform messaging & calls", sampleContent: { kind: "chat", items: ["Family Group: Dinner at 7pm?", "Alex: Sent photos from the trip."] } },
  { id: "com.spotify.music", name: "Spotify", developer: "Spotify AB", category: "Media", version: "9.0.12", size: "89 MB", rating: "4.4", trackers: 5, permissions: ["net"], color: "#15803d", summary: "Music streaming, podcasts & offline playlists", sampleContent: { kind: "media", items: ["Midnight Horizon · Synthwave Mix", "Deep Focus · Lo-Fi Beats", "Privacy Weekly · Ep. 42"] } },
  { id: "com.google.android.youtube", name: "YouTube", developer: "Google LLC", category: "Media", version: "20.04.1", size: "112 MB", rating: "4.2", trackers: 6, permissions: ["camera", "mic", "net"], color: "#dc2626", summary: "Video streaming & subscriptions (sandboxed)", sampleContent: { kind: "feed", items: ["How Memory Tagging Stops Exploits · 14m", "Callidus OS Architecture · 19m", "Alpine Nightlapse 4K · 8m"] } },
  { id: "com.instagram.android", name: "Instagram", developer: "Meta Platforms", category: "Social", version: "364.0", size: "96 MB", rating: "4.1", trackers: 7, permissions: ["camera", "mic", "location", "net"], color: "#db2777", summary: "Photos, reels & direct messages", sampleContent: { kind: "feed", items: ["@studio.nordic — Golden hour architecture", "@trail.logs — Mountain ridge sunrise", "@minimal.desk — Clean workspace setup"] } },
  { id: "org.telegram.messenger", name: "Telegram", developer: "Telegram FZ-LLC", category: "Messaging", version: "11.6.1", size: "44 MB", rating: "4.3", trackers: 2, permissions: ["camera", "mic", "location", "net"], color: "#0284c7", summary: "Cloud channels, groups & secret chats", sampleContent: { kind: "chat", items: ["FOSS Releases: New kernel patch live", "Saved Notes: Checklist updated"] } },
  { id: "org.mozilla.firefox", name: "Firefox", developer: "Mozilla", category: "Browser", version: "134.0", size: "94 MB", rating: "4.7", trackers: 1, permissions: ["camera", "mic", "net"], color: "#ea580c", summary: "Gecko browser with extension support", sampleContent: { kind: "browser", items: ["duckduckgo.com", "wikipedia.org", "developer.mozilla.org"] } },
  { id: "com.google.android.apps.maps", name: "Google Maps", developer: "Google LLC", category: "Navigation", version: "25.02.0", size: "138 MB", rating: "4.3", trackers: 5, permissions: ["location", "mic", "net"], color: "#0d9488", summary: "Turn-by-turn maps & transit (opt-in GPS)", sampleContent: { kind: "map", items: ["Central Station · 12 min walk", "City Library · 8 min transit", "Harbor View · 19 min bike"] } },
  { id: "notion.id", name: "Notion", developer: "Notion Labs", category: "Productivity", version: "0.6.40", size: "72 MB", rating: "4.5", trackers: 3, permissions: ["camera", "net"], color: "#334155", summary: "Notes, wikis & project databases", sampleContent: { kind: "notes", items: ["Q1 Roadmap Draft", "Travel Packing List", "Reading Queue 2026"] } },
  { id: "md.obsidian", name: "Obsidian", developer: "Dynalist Inc.", category: "Productivity", version: "1.8.2", size: "38 MB", rating: "4.8", trackers: 0, permissions: [], color: "#7c3aed", summary: "Local-first markdown knowledge base", sampleContent: { kind: "notes", items: ["Daily Journal.md", "Architecture Specs.md", "Book Highlights.md"] } },
  { id: "com.discord", name: "Discord", developer: "Discord Inc.", category: "Social", version: "261.0", size: "105 MB", rating: "4.2", trackers: 4, permissions: ["camera", "mic", "net"], color: "#4f46e5", summary: "Voice rooms, servers & community chat", sampleContent: { kind: "chat", items: ["#general — Anyone testing the new build?", "#audio — Lobby voice active (2)"] } },
  { id: "com.netflix.mediaclient", name: "Netflix", developer: "Netflix Inc.", category: "Media", version: "9.2.0", size: "88 MB", rating: "4.1", trackers: 4, permissions: ["net"], color: "#b91c1c", summary: "Movies & series streaming (Widevine L1)", sampleContent: { kind: "feed", items: ["Continue Watching: Signal Zero (Ep 3)", "Top Pick: North Atlantic Docuseries"] } },
];

const SAMPLE_APKS = [
  { fileName: "aurorastore-4.6.4.apk", packageName: "com.aurora.store", name: "Aurora Store", version: "4.6.4", size: "9.4 MB", trackers: 0, permissions: ["net"], color: "#0ea5e9", summary: "Anonymous Play Store client — zero Google account required", signed: true },
  { fileName: "bitwarden-mobile-2026.apk", packageName: "com.x8bit.bitwarden", name: "Bitwarden", version: "2026.1.0", size: "32.1 MB", trackers: 0, permissions: ["camera", "net"], color: "#2563eb", summary: "Open-source encrypted password manager", signed: true },
  { fileName: "revanced-music-8.apk", packageName: "app.revanced.music", name: "Harmony Music", version: "8.1.2", size: "22.6 MB", trackers: 1, permissions: ["net"], color: "#9333ea", summary: "Lightweight music player APK with background audio", signed: true },
  { fileName: "ad-heavy-flashlight.apk", packageName: "com.shady.torch.demo", name: "Flashlight Demo (Audit)", version: "1.0.9", size: "6.8 MB", trackers: 6, permissions: ["camera", "mic", "location", "net"], color: "#dc2626", summary: "Test APK demonstrating Callidus tracker & permission blocking", signed: false },
];

const INITIAL_CONTACTS = [
  { id: "c1", name: "Elena Vance", number: "+41 44 555 0142", note: "PGP verified · Signal/Callidus", favorite: true },
  { id: "c2", name: "Marcus Chen", number: "+354 555 0198", note: "Relay operator", favorite: true },
  { id: "c3", name: "Sora Takahashi", number: "+81 3 5555 0114", note: "Security auditor", favorite: false },
  { id: "c4", name: "Emergency Dispatch", number: "112", note: "Local emergency line", favorite: false },
];

const DECOY_CONTACTS = [
  { id: "dc1", name: "Sam (Bakery)", number: "+44 20 7946 0101", note: "Weekend pickup", favorite: true },
  { id: "dc2", name: "City Library", number: "+44 20 7946 0202", note: "Hours 9-6", favorite: false },
];

const INITIAL_MESSAGES = [
  {
    id: "m1",
    contact: "Elena Vance",
    preview: "Keys rotated on epoch #1. Check the meeting doc.",
    unread: true,
    disappearingTimer: 30,
    safetyFingerprint: "34091 88412 90145 22910 88412 30192 48102 99120 48102 55910 11942 90214",
    verifiedSafetyNumbers: true,
    sealedSender: true,
    items: [
      { id: "mi1", from: "them", text: "Hey, did the new mixnet bridge come up cleanly?", time: "09:14", expiresIn: 30, burnAt: Date.now() + 45000, sealedSender: true, ratchetKey: "#482" },
      { id: "mi2", from: "me", text: "Yes, running 3-hop + cover chaff with zero drops.", time: "09:16", expiresIn: 30, burnAt: Date.now() + 60000, sealedSender: true, ratchetKey: "#483" },
      { id: "mi3", from: "them", text: "Keys rotated on epoch #1. Check the meeting doc.", time: "09:18", expiresIn: 30, burnAt: Date.now() + 75000, sealedSender: true, ratchetKey: "#484" },
    ],
  },
  {
    id: "m2",
    contact: "Marcus Chen",
    preview: "Node Reykjavik-04 passed attestation.",
    unread: false,
    disappearingTimer: 0,
    safetyFingerprint: "71042 19904 44912 88102 33104 90123 55910 22019 77810 44210 99812 34102",
    verifiedSafetyNumbers: false,
    sealedSender: true,
    items: [
      { id: "mi4", from: "them", text: "Node Reykjavik-04 passed attestation.", time: "Yesterday", expiresIn: 0, burnAt: null, sealedSender: true, ratchetKey: "#201" },
    ],
  },
];

const DECOY_MESSAGES = [
  {
    id: "dm1",
    contact: "Sam (Bakery)",
    preview: "Your sourdough loaf is ready at noon!",
    unread: false,
    items: [{ id: "dmi1", from: "them", text: "Your sourdough loaf is ready at noon!", time: "10:05" }],
  },
];

const INITIAL_MAIL = [
  {
    id: "e1",
    from: "ops@callidus.local",
    subject: "Verified Slot B (v4) Attestation Passed",
    time: "08:40",
    read: false,
    body: "All four boot stages matched their expected SHA-256 digests. Monotonic anti-rollback floor is set to v4. Headers were automatically scrubbed before delivery.",
  },
  {
    id: "e2",
    from: "elena@proton.example",
    subject: "Quarterly Privacy Audit Checklist",
    time: "Yesterday",
    read: true,
    body: "Attached draft review covering RF isolation, per-app circuit isolation, and hardware sensor kill-switch enforcement.",
  },
];

const DECOY_MAIL = [
  {
    id: "de1",
    from: "library@city.example",
    subject: "Book Hold Ready",
    time: "Today",
    read: true,
    body: "Your reserved paperback is ready for pickup at the front desk through Friday.",
  },
];

function createPhoneData() {
  const today = new Date();
  const isoDay = (offset = 0) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };

  return {
    contacts: INITIAL_CONTACTS.map((c) => ({ ...c })),
    calls: [
      { id: "cl1", name: "Elena Vance", number: "+41 44 555 0142", direction: "Incoming", duration: "04:12", time: "09:22", encrypted: true },
      { id: "cl2", name: "Marcus Chen", number: "+354 555 0198", direction: "Outgoing", duration: "01:48", time: "Yesterday", encrypted: true },
    ],
    threads: INITIAL_MESSAGES.map((t) => ({ ...t, items: t.items.map((i) => ({ ...i })) })),
    mail: INITIAL_MAIL.map((m) => ({ ...m })),
    events: [
      { id: "ev1", date: isoDay(0), time: "14:00", title: "Audit key rotation", location: "Local Vault" },
      { id: "ev2", date: isoDay(2), time: "10:30", title: "Design review call", location: "Encrypted Room" },
    ],
    tasks: [
      { id: "tk1", title: "Verify backup recovery phrase offline", done: false },
      { id: "tk2", title: "Test duress PIN before travel", done: true },
      { id: "tk3", title: "Strip metadata from conference photos", done: false },
    ],
    alarms: [
      { id: "al1", time: "07:00", label: "Wake up", days: "Weekdays", enabled: true },
      { id: "al2", time: "22:30", label: "Nightly key rotation reminder", days: "Daily", enabled: false },
    ],
    photos: [
      { id: "ph1", title: "Alpine Ridge", palette: ["#0f172a", "#1e3a5f", "#34d399"], created: "Today · 08:15", stripped: true, removedMeta: ["EXIF GPSLatitude", "EXIF GPSLongitude", "Device Model"] },
      { id: "ph2", title: "Harbor Dusk", palette: ["#111827", "#312e81", "#38bdf8"], created: "Yesterday · 18:42", stripped: true, removedMeta: ["SerialNumber", "DateTimeOriginal"] },
      { id: "ph3", title: "Nordic Pines", palette: ["#062119", "#065f46", "#a7f3d0"], created: "Dec 19 · 11:04", stripped: true, removedMeta: ["EXIF GPSAltitude", "Software"] },
    ],
    recordings: [
      { id: "vr1", title: "Field memo 01", duration: "00:34", created: "Today · 09:05", encrypted: true },
    ],
    files: [
      { id: "f1", name: "threat-model.md", folder: "/ephemeral", size: "4.2 KB", readOnly: false, content: "1. Assume hostile baseband\n2. Isolate per-app circuits\n3. Wipe volatile RAM on lock" },
      { id: "f2", name: "meeting-notes.txt", folder: "/ephemeral", size: "1.1 KB", readOnly: false, content: "Review OHTTP DNS relay latency and cover chaff rates." },
      { id: "f3", name: "boot-manifest.sig", folder: "/system (RO)", size: "2.0 KB", readOnly: true, content: "Immutable signed manifest — read-only partition Slot B (v4)." },
    ],
    mapBookmarks: [
      { id: "bm1", name: "Central Station", coords: "47.3779, 8.5402", x: 52, y: 44 },
      { id: "bm2", name: "Botanical Park", coords: "47.3586, 8.5608", x: 68, y: 68 },
      { id: "bm3", name: "River Library", coords: "47.3712, 8.5260", x: 30, y: 58 },
    ],
    store: STORE_CATALOG.map((a) => ({ ...a })),
    sandboxedPlayEnabled: true,
    apkSideloadEnabled: true,
    installedAndroidApps: [
      {
        id: "org.thoughtcrime.securesms",
        packageName: "org.thoughtcrime.securesms",
        name: "Signal",
        developer: "Signal Foundation",
        category: "Messaging",
        version: "7.28.4",
        size: "58 MB",
        source: "Play Store (Sandboxed)",
        color: "#2c6bed",
        trackers: 0,
        trackersBlocked: 0,
        signed: true,
        stripTrackers: true,
        isolated: true,
        permissions: { net: true, camera: false, mic: false, location: false },
        sampleContent: { kind: "chat", items: ["Maya: Verified your safety number!", "Dev Group: Build 7.28 looks crisp."] },
        installedAt: "Preinstalled",
      },
    ],
    weatherCity: "zurich",
    notifications: [
      { id: "n1", app: "Shield", title: "All hardware sensors blocked", time: "Now" },
      { id: "n2", app: "Mail", title: "Verified Slot B (v4) attestation passed", time: "08:40" },
      { id: "n3", app: "Messages", title: "Elena Vance sent an encrypted message", time: "09:18" },
    ],
    quickToggles: {
      dnd: false,
      torch: false,
      brightness: 95,
      volume: 70,
      batterySaver: false,
      backgroundRestricted: false,
      batterySaverPrevChaff: true,
      batterySaverPrevBrightness: 95,
    },
    permissionRequests: createDefaultPermRequests(),
    permissionLog: [
      { id: "pl1", appName: "Anon Browser", sensor: "camera", decision: "Denied", time: "08:42", note: "Blocked by default policy" },
      { id: "pl2", appName: "Vault Notes", sensor: "location", decision: "Denied", time: "08:40", note: "Zero-sensor isolation" },
    ],
  };
}

function createDefaultPermRequests() {
  return [
    {
      id: "pr-browser-loc",
      appId: "anon-browser",
      appName: "Anon Browser",
      source: "Built-in Sandbox",
      sensor: "location",
      reason: "Approximate city for local search results",
      requestedAt: "2m ago",
      isAndroid: false,
    },
    {
      id: "pr-signal-cam",
      appId: "org.thoughtcrime.securesms",
      appName: "Signal",
      source: "Play Store (Sandboxed)",
      sensor: "camera",
      reason: "Scan contact safety-number QR code",
      requestedAt: "5m ago",
      isAndroid: true,
    },
    {
      id: "pr-msg-mic",
      appId: "messages",
      appName: "Messages",
      source: "Built-in Sandbox",
      sensor: "mic",
      reason: "Record encrypted ephemeral voice note",
      requestedAt: "9m ago",
      isAndroid: false,
    },
  ];
}

export function createPhoneStore() {
  let data = createPhoneData();

  return {
    reset() {
      data = createPhoneData();
    },
    wipeSensitive() {
      data.calls = [];
      data.threads = [];
      data.mail = [];
      data.recordings = [];
      data.photos = [];
      data.installedAndroidApps = [];
      data.permissionRequests = [];
      data.permissionLog = [];
      data.files = data.files.filter((f) => f.readOnly);
      data.notifications = [
        { id: `n-${crypto.randomBytes(3).toString("hex")}`, app: "Shield", title: "RAM wiped & session keys shredded", time: "Now" },
      ];
    },
    snapshot(persona = "primary") {
      if (persona === "decoy") {
        return {
          contacts: DECOY_CONTACTS,
          calls: [{ id: "dcl1", name: "Sam (Bakery)", number: "+44 20 7946 0101", direction: "Incoming", duration: "00:45", time: "Yesterday", encrypted: false }],
          threads: DECOY_MESSAGES,
          mail: DECOY_MAIL,
          events: [{ id: "dev1", date: new Date().toISOString().slice(0, 10), time: "12:00", title: "Pick up sourdough", location: "High St Bakery" }],
          tasks: [{ id: "dtk1", title: "Buy coffee beans", done: false }],
          alarms: data.alarms,
          photos: [{ id: "dph1", title: "Morning Latte", palette: ["#3f2e21", "#785a40", "#e5c39c"], created: "Today · 08:10", stripped: true, removedMeta: [] }],
          recordings: [],
          files: data.files.filter((f) => f.readOnly),
          mapBookmarks: data.mapBookmarks,
          store: data.store,
          playCatalog: PLAY_STORE_CATALOG,
          sampleApks: SAMPLE_APKS,
          sandboxedPlayEnabled: false,
          apkSideloadEnabled: false,
          installedAndroidApps: [],
          permissionRequests: [],
          permissionLog: [],
          weather: WEATHER_CITIES[data.weatherCity],
          weatherCities: Object.entries(WEATHER_CITIES).map(([id, w]) => ({ id, city: w.city })),
          notifications: [{ id: "dn1", app: "Calendar", title: "Pick up sourdough at 12:00", time: "Now" }],
          quickToggles: { ...data.quickToggles },
        };
      }
      return {
        ...data,
        playCatalog: PLAY_STORE_CATALOG,
        sampleApks: SAMPLE_APKS,
        weather: WEATHER_CITIES[data.weatherCity],
        weatherCities: Object.entries(WEATHER_CITIES).map(([id, w]) => ({ id, city: w.city })),
      };
    },
    data() {
      return data;
    },
  };
}

export function registerPhoneRoutes(app, { os, phoneStore, sanitizeInput, buildStatusSnapshot, SANDBOX_CAP_BITS, SANDBOX_APPS }) {
  const mkId = (prefix) => `${prefix}-${crypto.randomBytes(4).toString("hex")}`;
  const nowTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  app.post("/api/phone/contact", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const name = String(req.body?.name || "").trim().slice(0, 60);
    const number = String(req.body?.number || "").trim().slice(0, 32);
    const note = String(req.body?.note || "").trim().slice(0, 120);
    if (!name || !number) return res.status(400).json({ error: "Name and number required" });
    phoneStore.data().contacts.unshift({ id: mkId("c"), name, number, note, favorite: false });
    os.lastAction = `Added private contact: ${name}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/call", (req, res) => {
    const name = String(req.body?.name || "Unknown").trim().slice(0, 60);
    const number = String(req.body?.number || "").trim().slice(0, 32);
    const duration = String(req.body?.duration || "00:05").trim().slice(0, 12);
    if (!number) return res.status(400).json({ error: "Number required" });
    if (os.persona !== "decoy") {
      phoneStore.data().calls.unshift({
        id: mkId("cl"),
        name,
        number,
        direction: "Outgoing",
        duration,
        time: nowTime(),
        encrypted: !os.radios.basebandIsolated ? false : true,
      });
    }
    os.lastAction = `Simulated call to ${name} (${duration})`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/message", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const contact = String(req.body?.contact || "").trim().slice(0, 60);
    const rawText = String(req.body?.text || "").trim().slice(0, 2000);
    const reqExpires = Number(req.body?.expiresIn);
    const sealedSender = req.body?.sealedSender !== undefined ? Boolean(req.body.sealedSender) : true;
    if (!contact || !rawText) return res.status(400).json({ error: "Contact and message required" });
    const clean = os.scopes.autoStripMetadata ? sanitizeInput(rawText).cleaned : rawText;
    const d = phoneStore.data();
    let thread = d.threads.find((t) => t.contact.toLowerCase() === contact.toLowerCase());
    if (!thread) {
      thread = {
        id: mkId("m"),
        contact,
        preview: "",
        unread: false,
        disappearingTimer: 0,
        safetyFingerprint: "11902 44810 99014 33019 88102 77014 22019 88102 33401 99120 44810 55102",
        verifiedSafetyNumbers: false,
        sealedSender: true,
        items: [],
      };
      d.threads.unshift(thread);
    }
    const expiresIn = Number.isFinite(reqExpires) && reqExpires >= 0 ? reqExpires : (thread.disappearingTimer || 0);
    const burnAt = expiresIn > 0 ? Date.now() + expiresIn * 1000 : null;
    const ratchetKey = `#${Math.floor(100 + Math.random() * 900)}`;

    thread.items.push({
      id: mkId("mi"),
      from: "me",
      text: clean,
      time: nowTime(),
      expiresIn,
      burnAt,
      sealedSender,
      ratchetKey,
    });
    thread.preview = clean.slice(0, 72);
    thread.unread = false;
    os.lastAction = `Sent E2EE message to ${contact}${expiresIn ? ` (Self-destruct ${expiresIn}s)` : ""}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/message/timer", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const contact = String(req.body?.contact || "").trim();
    const timer = Math.max(0, Number(req.body?.timer || 0));
    const d = phoneStore.data();
    let thread = d.threads.find((t) => t.contact.toLowerCase() === contact.toLowerCase());
    if (thread) {
      thread.disappearingTimer = timer;
      os.lastAction = `Set disappearing timer for ${contact} to ${timer ? `${timer}s` : "Off"}`;
    }
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/message/verify-safety", (req, res) => {
    const contact = String(req.body?.contact || "").trim();
    const d = phoneStore.data();
    let thread = d.threads.find((t) => t.contact.toLowerCase() === contact.toLowerCase());
    if (thread) {
      thread.verifiedSafetyNumbers = !thread.verifiedSafetyNumbers;
      os.lastAction = `${thread.verifiedSafetyNumbers ? "Verified" : "Unverified"} safety numbers for ${contact}`;
    }
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/message/burn", (req, res) => {
    const contact = String(req.body?.contact || "").trim();
    const messageId = String(req.body?.messageId || "");
    const d = phoneStore.data();
    let thread = d.threads.find((t) => t.contact.toLowerCase() === contact.toLowerCase());
    if (thread) {
      thread.items = thread.items.filter((m) => m.id !== messageId);
      if (thread.items.length) {
        thread.preview = thread.items[thread.items.length - 1].text.slice(0, 72);
      } else {
        thread.preview = "(Disintegrated)";
      }
      os.lastAction = `Self-destructed expired ephemeral message`;
    }
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/mail", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const to = String(req.body?.to || "").trim().slice(0, 80);
    const subject = String(req.body?.subject || "(No Subject)").trim().slice(0, 120);
    const body = String(req.body?.body || "").trim().slice(0, 4000);
    if (!to || !body) return res.status(400).json({ error: "Recipient and body required" });
    const cleanBody = os.scopes.autoStripMetadata ? sanitizeInput(body).cleaned : body;
    phoneStore.data().mail.unshift({
      id: mkId("e"),
      from: `You → ${to}`,
      subject,
      time: nowTime(),
      read: true,
      body: cleanBody,
    });
    os.lastAction = `Encrypted email queued via mixnet to ${to}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/mail/:id/read", (req, res) => {
    const item = phoneStore.data().mail.find((m) => m.id === req.params.id);
    if (item) item.read = true;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/calendar", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const title = String(req.body?.title || "").trim().slice(0, 80);
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const time = String(req.body?.time || "09:00").slice(0, 5);
    const location = String(req.body?.location || "").trim().slice(0, 60);
    if (!title) return res.status(400).json({ error: "Event title required" });
    phoneStore.data().events.push({ id: mkId("ev"), title, date, time, location });
    os.lastAction = `Scheduled private event: ${title}`;
    res.json(buildStatusSnapshot());
  });

  app.delete("/api/phone/calendar/:id", (req, res) => {
    const d = phoneStore.data();
    d.events = d.events.filter((e) => e.id !== req.params.id);
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/task", (req, res) => {
    const title = String(req.body?.title || "").trim().slice(0, 120);
    if (!title) return res.status(400).json({ error: "Task title required" });
    phoneStore.data().tasks.unshift({ id: mkId("tk"), title, done: false });
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/task/:id/toggle", (req, res) => {
    const t = phoneStore.data().tasks.find((x) => x.id === req.params.id);
    if (t) t.done = !t.done;
    res.json(buildStatusSnapshot());
  });

  app.delete("/api/phone/task/:id", (req, res) => {
    const d = phoneStore.data();
    d.tasks = d.tasks.filter((x) => x.id !== req.params.id);
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/alarm", (req, res) => {
    const time = String(req.body?.time || "").trim().slice(0, 5);
    const label = String(req.body?.label || "Alarm").trim().slice(0, 48);
    if (!/^\d{2}:\d{2}$/.test(time)) return res.status(400).json({ error: "Time must be HH:MM" });
    phoneStore.data().alarms.push({ id: mkId("al"), time, label, days: "Daily", enabled: true });
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/alarm/:id/toggle", (req, res) => {
    const al = phoneStore.data().alarms.find((x) => x.id === req.params.id);
    if (al) al.enabled = !al.enabled;
    res.json(buildStatusSnapshot());
  });

  app.delete("/api/phone/alarm/:id", (req, res) => {
    const d = phoneStore.data();
    d.alarms = d.alarms.filter((x) => x.id !== req.params.id);
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/photo", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const title = String(req.body?.title || "Capture").trim().slice(0, 48);
    const palettes = [
      ["#0f172a", "#0e7490", "#67e8f9"],
      ["#1e1b4b", "#4338ca", "#c4b5fd"],
      ["#052e16", "#047857", "#6ee7b7"],
      ["#1f2937", "#475569", "#cbd5e1"],
    ];
    const palette = palettes[crypto.randomInt(0, palettes.length)];
    phoneStore.data().photos.unshift({
      id: mkId("ph"),
      title,
      palette,
      created: `Today · ${nowTime()}`,
      stripped: true,
      removedMeta: ["EXIF GPSLatitude", "EXIF GPSLongitude", "Device Serial", "Lens Make"],
    });
    os.lastAction = `Captured "${title}" with EXIF metadata stripped`;
    res.json(buildStatusSnapshot());
  });

  app.delete("/api/phone/photo/:id", (req, res) => {
    const d = phoneStore.data();
    d.photos = d.photos.filter((x) => x.id !== req.params.id);
    os.lastAction = "Photo zeroed and removed from ephemeral storage";
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/recording", (req, res) => {
    const title = String(req.body?.title || `Voice memo`).trim().slice(0, 48);
    const duration = String(req.body?.duration || "00:12").trim().slice(0, 10);
    phoneStore.data().recordings.unshift({
      id: mkId("vr"),
      title,
      duration,
      created: `Today · ${nowTime()}`,
      encrypted: true,
    });
    os.lastAction = `Saved encrypted voice memo: ${title}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/file", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const name = String(req.body?.name || "").trim().slice(0, 64).replace(/[\\/]/g, "");
    const content = String(req.body?.content || "").slice(0, 8192);
    if (!name) return res.status(400).json({ error: "File name required" });
    const size = `${Math.max(0.1, Buffer.byteLength(content, "utf8") / 1024).toFixed(1)} KB`;
    phoneStore.data().files.unshift({
      id: mkId("f"),
      name,
      folder: "/ephemeral",
      size,
      readOnly: false,
      content,
    });
    os.lastAction = `Created ephemeral file: ${name}`;
    res.json(buildStatusSnapshot());
  });

  app.delete("/api/phone/file/:id", (req, res) => {
    const d = phoneStore.data();
    const target = d.files.find((f) => f.id === req.params.id);
    if (!target) return res.status(404).json({ error: "File not found" });
    if (target.readOnly) return res.status(403).json({ error: "Read-only system partition" });
    d.files = d.files.filter((f) => f.id !== req.params.id);
    os.lastAction = `Shredded file: ${target.name}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/map/bookmark", (req, res) => {
    const name = String(req.body?.name || "").trim().slice(0, 48);
    if (!name) return res.status(400).json({ error: "Place name required" });
    const x = 16 + crypto.randomInt(0, 68);
    const y = 18 + crypto.randomInt(0, 64);
    const lat = (47.34 + (100 - y) * 0.0007).toFixed(4);
    const lon = (8.5 + x * 0.0008).toFixed(4);
    phoneStore.data().mapBookmarks.push({ id: mkId("bm"), name, coords: `${lat}, ${lon}`, x, y });
    os.lastAction = `Saved offline map pin: ${name}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/weather/city", (req, res) => {
    const cityId = String(req.body?.cityId || "");
    if (!Object.hasOwn(WEATHER_CITIES, cityId)) {
      return res.status(400).json({ error: "Unknown region" });
    }
    phoneStore.data().weatherCity = cityId;
    os.lastAction = `Weather region set to ${WEATHER_CITIES[cityId].city} (no GPS used)`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/store/:id/toggle", (req, res) => {
    const item = phoneStore.data().store.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: "App not found" });
    item.installed = !item.installed;
    os.lastAction = `${item.name} ${item.installed ? "installed in isolated sandbox" : "removed & wiped"}`;
    res.json(buildStatusSnapshot());
  });

  // --- Sandboxed Play Store & APK Sideloading ---
  app.post("/api/phone/playstore/toggle-gms", (_req, res) => {
    const d = phoneStore.data();
    d.sandboxedPlayEnabled = !d.sandboxedPlayEnabled;
    os.lastAction = d.sandboxedPlayEnabled
      ? "Sandboxed Play Services enabled (unprivileged UserSandbox, zero root)"
      : "Sandboxed Play Services disabled & isolated";
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/playstore/toggle-sideload", (_req, res) => {
    const d = phoneStore.data();
    d.apkSideloadEnabled = !d.apkSideloadEnabled;
    os.lastAction = d.apkSideloadEnabled
      ? "APK sideloading enabled (static security scan enforced)"
      : "APK sideloading locked down";
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/playstore/install", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const d = phoneStore.data();
    if (!d.sandboxedPlayEnabled) {
      return res.status(403).json({ error: "Enable Sandboxed Play Services first" });
    }
    const appId = String(req.body?.appId || "");
    const entry = PLAY_STORE_CATALOG.find((a) => a.id === appId);
    if (!entry) return res.status(404).json({ error: "App not found in Play Store catalog" });
    const stripTrackers = req.body?.stripTrackers !== false;
    const isolated = req.body?.isolated !== false;
    const reqPerms = req.body?.permissions || {};
    const permissions = {
      net: typeof reqPerms.net === "boolean" ? reqPerms.net : entry.permissions.includes("net"),
      camera: typeof reqPerms.camera === "boolean" ? reqPerms.camera : false,
      mic: typeof reqPerms.mic === "boolean" ? reqPerms.mic : false,
      location: typeof reqPerms.location === "boolean" ? reqPerms.location : false,
    };

    const existing = d.installedAndroidApps.find((a) => a.id === entry.id);
    if (!existing) {
      d.installedAndroidApps.unshift({
        id: entry.id,
        packageName: entry.id,
        name: entry.name,
        developer: entry.developer,
        category: entry.category,
        version: entry.version,
        size: entry.size,
        source: "Play Store (Sandboxed)",
        color: entry.color,
        trackers: entry.trackers,
        trackersBlocked: stripTrackers ? entry.trackers * 3 : 0,
        signed: true,
        stripTrackers,
        isolated,
        permissions,
        sampleContent: entry.sampleContent,
        installedAt: nowTime(),
      });
    }
    d.notifications.unshift({
      id: mkId("n"),
      app: "Play Store",
      title: `${entry.name} installed${stripTrackers ? " · trackers stripped" : ""}`,
      time: "Now",
    });
    os.lastAction = `Installed ${entry.name} v${entry.version} inside unprivileged sandbox`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/apk/install", (req, res) => {
    if (os.persona === "decoy") return res.status(403).json({ error: "Decoy persona is read-only" });
    const d = phoneStore.data();
    if (!d.apkSideloadEnabled) {
      return res.status(403).json({ error: "APK sideloading is disabled in Security settings" });
    }
    const rawName = String(req.body?.name || req.body?.fileName || "custom-app.apk").trim().slice(0, 64);
    const cleanName = rawName.replace(/\.apk$/i, "").replace(/[-_]+/g, " ").trim() || "Custom App";
    const packageName = String(req.body?.packageName || `local.apk.${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "")}`)
      .trim()
      .slice(0, 72);
    const version = String(req.body?.version || "1.0.0").trim().slice(0, 24);
    const size = String(req.body?.size || "14.2 MB").trim().slice(0, 20);
    const sha256 = String(req.body?.sha256 || crypto.createHash("sha256").update(`${packageName}:${version}:${rawName}`).digest("hex"))
      .replace(/[^a-f0-9]/gi, "")
      .slice(0, 64);
    const trackers = Math.max(0, Math.min(20, Number(req.body?.trackers) || 0));
    const signed = req.body?.signed !== false;
    const stripTrackers = req.body?.stripTrackers !== false;
    const isolated = req.body?.isolated !== false;
    const color = /^#[0-9a-f]{6}$/i.test(String(req.body?.color || "")) ? req.body.color : "#0ea5e9";
    const reqPerms = req.body?.permissions || {};
    const permissions = {
      net: Boolean(reqPerms.net),
      camera: Boolean(reqPerms.camera),
      mic: Boolean(reqPerms.mic),
      location: Boolean(reqPerms.location),
    };

    const existing = d.installedAndroidApps.find((a) => a.packageName === packageName);
    if (existing) {
      existing.version = version;
      existing.sha256 = sha256;
      existing.permissions = permissions;
      existing.stripTrackers = stripTrackers;
      existing.isolated = isolated;
    } else {
      d.installedAndroidApps.unshift({
        id: packageName,
        packageName,
        name: cleanName,
        developer: signed ? "Verified APK Signature" : "Unsigned Local APK (Sandboxed)",
        category: "APK Sideload",
        version,
        size,
        source: "APK Sideload",
        color,
        trackers,
        trackersBlocked: stripTrackers ? trackers * 2 : 0,
        signed,
        sha256,
        stripTrackers,
        isolated,
        permissions,
        sampleContent: {
          kind: "apk",
          items: [
            `Package: ${packageName}`,
            `SHA-256: ${sha256.slice(0, 16)}…${sha256.slice(-8)}`,
            `Sandbox: ${isolated ? "Isolated UserSandbox" : "Standard"}`,
            `Trackers: ${stripTrackers ? "Stripped at syscall/net boundary" : `${trackers} active`}`,
          ],
        },
        installedAt: nowTime(),
      });
    }
    d.notifications.unshift({
      id: mkId("n"),
      app: "APK Installer",
      title: `Sideloaded ${cleanName} v${version}${signed ? " · verified" : " · sandboxed unsigned"}`,
      time: "Now",
    });
    os.lastAction = `Sideloaded APK ${cleanName} (${packageName}) with static permission audit`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/android-app/:id/perm", (req, res) => {
    const appEntry = phoneStore.data().installedAndroidApps.find((a) => a.id === req.params.id);
    if (!appEntry) return res.status(404).json({ error: "Installed app not found" });
    const perm = String(req.body?.perm || "");
    if (["net", "camera", "mic", "location"].includes(perm)) {
      appEntry.permissions[perm] = !appEntry.permissions[perm];
      os.lastAction = `${appEntry.name}: ${perm} ${appEntry.permissions[perm] ? "granted" : "revoked"}`;
    } else if (perm === "stripTrackers") {
      appEntry.stripTrackers = !appEntry.stripTrackers;
      os.lastAction = `${appEntry.name}: tracker stripping ${appEntry.stripTrackers ? "enabled" : "disabled"}`;
    } else {
      return res.status(400).json({ error: "Unknown permission key" });
    }
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/android-app/:id/launch", (req, res) => {
    const appEntry = phoneStore.data().installedAndroidApps.find((a) => a.id === req.params.id);
    if (!appEntry) return res.status(404).json({ error: "Installed app not found" });
    if (appEntry.stripTrackers && appEntry.trackers > 0) {
      appEntry.trackersBlocked = (appEntry.trackersBlocked || 0) + appEntry.trackers;
    }
    os.lastAction = `Launched ${appEntry.name} in ${appEntry.isolated ? "isolated sandbox" : "standard profile"}`;
    res.json({ app: appEntry, status: buildStatusSnapshot() });
  });

  app.delete("/api/phone/android-app/:id", (req, res) => {
    const d = phoneStore.data();
    const target = d.installedAndroidApps.find((a) => a.id === req.params.id);
    if (!target) return res.status(404).json({ error: "App not found" });
    d.installedAndroidApps = d.installedAndroidApps.filter((a) => a.id !== req.params.id);
    os.lastAction = `Uninstalled & wiped sandbox data for ${target.name}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/notifications/clear", (_req, res) => {
    phoneStore.data().notifications = [];
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/notifications/:id/dismiss", (req, res) => {
    const d = phoneStore.data();
    d.notifications = d.notifications.filter((n) => n.id !== req.params.id);
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/notifications/:id/reply", (req, res) => {
    const d = phoneStore.data();
    const target = d.notifications.find((n) => n.id === req.params.id);
    if (!target) return res.status(404).json({ error: "Notification not found" });
    const rawText = String(req.body?.text || "").trim().slice(0, 180);
    if (!rawText) return res.status(400).json({ error: "Reply text is required" });
    const text = os.scopes.autoStripMetadata ? sanitizeInput(rawText).cleaned : rawText;
    if (d.threads?.length) {
      const needle = String(target.title || "").toLowerCase();
      const thread =
        d.threads.find((t) => {
          const first = String(t.contact || "").split(" ")[0].toLowerCase();
          return first && needle.includes(first);
        }) || d.threads[0];
      thread.items.push({ id: mkId("mi"), from: "me", text, time: nowTime() });
      thread.preview = text.slice(0, 72);
      thread.unread = false;
    }
    d.notifications = d.notifications.filter((n) => n.id !== req.params.id);
    os.lastAction = `Quick reply sent for ${target.app} (${text.length} chars)`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/quick", (req, res) => {
    const d = phoneStore.data();
    const qt = d.quickToggles;
    if (typeof req.body?.dnd === "boolean") qt.dnd = req.body.dnd;
    if (typeof req.body?.torch === "boolean") qt.torch = req.body.torch;
    if (typeof req.body?.batterySaver === "boolean" && req.body.batterySaver !== qt.batterySaver) {
      qt.batterySaver = req.body.batterySaver;
      if (qt.batterySaver) {
        qt.batterySaverPrevChaff = Boolean(os.router.coverChaffEnabled);
        qt.batterySaverPrevBrightness = qt.brightness;
        qt.backgroundRestricted = true;
        os.router.coverChaffEnabled = false;
        qt.brightness = Math.min(qt.brightness, 65);
        d.notifications = [
          {
            id: mkId("n"),
            app: "Battery Saver",
            title: "Background processes & network chaffing paused",
            time: "Now",
          },
          ...d.notifications.filter((n) => n.app !== "Battery Saver"),
        ];
        os.lastAction = "Battery Saver enabled · background apps restricted & mixnet chaff paused";
      } else {
        qt.backgroundRestricted = false;
        os.router.coverChaffEnabled = Boolean(qt.batterySaverPrevChaff);
        qt.brightness = Math.max(25, Math.min(100, qt.batterySaverPrevBrightness || 95));
        d.notifications = d.notifications.filter((n) => n.app !== "Battery Saver");
        os.lastAction = `Battery Saver disabled · background restored & chaff ${os.router.coverChaffEnabled ? "resumed" : "unchanged"}`;
      }
    }
    if (Number.isInteger(req.body?.brightness) && req.body.brightness >= 25 && req.body.brightness <= 100) {
      qt.brightness = req.body.brightness;
    }
    if (Number.isInteger(req.body?.volume) && req.body.volume >= 0 && req.body.volume <= 100) {
      qt.volume = req.body.volume;
    }
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/permissions/:id/decide", (req, res) => {
    const d = phoneStore.data();
    const decision = String(req.body?.decision || "");
    if (!["allow", "once", "deny"].includes(decision)) {
      return res.status(400).json({ error: "Invalid decision (expected allow, once, or deny)" });
    }
    const idx = d.permissionRequests.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Permission request not found" });
    const reqItem = d.permissionRequests[idx];
    const grant = decision === "allow" || decision === "once";
    const sensor = reqItem.sensor;
    const hwBlocked = !os.sensors[sensor];

    if (reqItem.isAndroid) {
      const appEntry = d.installedAndroidApps.find((a) => a.id === reqItem.appId);
      if (appEntry) appEntry.permissions[sensor] = grant;
    } else if (SANDBOX_APPS?.has(reqItem.appId) && SANDBOX_CAP_BITS?.[sensor]) {
      os.broker.setCapabilityBit(reqItem.appId, SANDBOX_CAP_BITS[sensor], grant);
    }

    const label = !grant
      ? "Denied"
      : hwBlocked
      ? decision === "once"
        ? "Once (Gated)"
        : "Allowed (Gated)"
      : decision === "once"
      ? "Allowed once"
      : "Allowed";

    d.permissionRequests.splice(idx, 1);
    d.permissionLog.unshift({
      id: mkId("pl"),
      appName: reqItem.appName,
      sensor,
      decision: label,
      time: nowTime(),
      note: !grant
        ? "Access request denied"
        : hwBlocked
        ? `Global ${sensor} kill-switch blocks hardware`
        : decision === "once"
        ? "One-time session grant (wiped on lock)"
        : "Granted within app sandbox",
    });
    os.lastAction = `${reqItem.appName} ${sensor} request: ${label}`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/permissions/revoke-sensor", (req, res) => {
    const sensor = String(req.body?.sensor || "");
    if (!["camera", "mic", "location"].includes(sensor)) {
      return res.status(400).json({ error: "Unknown sensor (expected camera, mic, or location)" });
    }
    const d = phoneStore.data();
    const bit = SANDBOX_CAP_BITS?.[sensor];
    if (SANDBOX_APPS && bit) {
      for (const appId of SANDBOX_APPS) {
        os.broker.setCapabilityBit(appId, bit, false);
      }
    }
    for (const appEntry of d.installedAndroidApps) {
      appEntry.permissions[sensor] = false;
    }
    os.sensors[sensor] = false;
    d.permissionLog.unshift({
      id: mkId("pl"),
      appName: "All Apps",
      sensor,
      decision: "Revoked All",
      time: nowTime(),
      note: "Global kill-switch enforced & per-app grants cleared",
    });
    os.lastAction = `Revoked ${sensor} from all apps and locked hardware kill-switch`;
    res.json(buildStatusSnapshot());
  });

  app.post("/api/phone/permissions/reset-demo", (_req, res) => {
    const d = phoneStore.data();
    d.permissionRequests = createDefaultPermRequests();
    os.lastAction = "Queued sample camera, microphone & location access requests for review";
    res.json(buildStatusSnapshot());
  });
}
