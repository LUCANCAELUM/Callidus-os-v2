(function () {
  // Module-local UI states for interactive everyday apps & Android runtime
  const ui = {
    dialNumber: "",
    phoneTab: "keypad",
    activeCall: null,
    activeThread: null,
    activeMailId: null,
    composingMail: false,
    contactQuery: "",
    addingContact: false,
    selectedPhotoId: null,
    activeFileId: null,
    addingFile: false,
    calMonthOffset: 0,
    calSelectedDate: new Date().toISOString().slice(0, 10),
    clockTab: "world",
    swRunning: false,
    swElapsedMs: 0,
    swStartedAt: 0,
    swTimerId: null,
    swLaps: [],
    tmSecs: 60,
    tmRemaining: 60,
    tmRunning: false,
    tmTimerId: null,
    calcExpr: "0",
    calcHistory: "",
    selectedPinId: "bm1",
    voiceRecording: false,
    voiceSecs: 0,
    voiceTimerId: null,
    audioCtx: null,
    audioNodes: null,
    musicPlaying: false,
    musicTrackIdx: 0,
    musicVolume: 0.45,
    musicProgress: 0,
    musicIntervalId: null,
    // Play Store & APK Sideload state
    playTab: "catalog",
    playQuery: "",
    pendingInstall: null, // app object from catalog for pre-install permission screen
    pendingApk: null, // scanned apk object before install
    androidAppTab: "app", // "app" | "perms"
    androidNotes: {},
    androidChats: {},
  };

  const TRACKS = [
    { title: "Nordic Drift", artist: "Local Synth", freqs: [174.61, 220.0, 261.63], duration: 180 },
    { title: "Silent Harbor", artist: "Local Synth", freqs: [196.0, 246.94, 293.66], duration: 210 },
    { title: "Obsidian Pulse", artist: "Local Synth", freqs: [146.83, 220.0, 293.66], duration: 165 },
  ];

  function stopAmbientAudio() {
    if (ui.musicIntervalId) {
      clearInterval(ui.musicIntervalId);
      ui.musicIntervalId = null;
    }
    if (ui.audioNodes) {
      try {
        ui.audioNodes.oscs.forEach((o) => o.stop());
      } catch {
        // already stopped
      }
      ui.audioNodes = null;
    }
    ui.musicPlaying = false;
  }

  function startAmbientAudio(trackIdx) {
    stopAmbientAudio();
    const track = TRACKS[trackIdx];
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) {
        if (!ui.audioCtx) ui.audioCtx = new AudioCtor();
        if (ui.audioCtx.state === "suspended") ui.audioCtx.resume();
        const master = ui.audioCtx.createGain();
        master.gain.value = ui.musicVolume * 0.12;
        master.connect(ui.audioCtx.destination);
        const oscs = track.freqs.map((freq, i) => {
          const osc = ui.audioCtx.createOscillator();
          osc.type = i === 0 ? "sine" : "triangle";
          osc.frequency.value = freq;
          const g = ui.audioCtx.createGain();
          g.gain.value = i === 0 ? 0.55 : 0.25;
          osc.connect(g);
          g.connect(master);
          osc.start();
          return osc;
        });
        ui.audioNodes = { oscs, master };
      }
    } catch {
      // Headless browser audio fallback
    }
    ui.musicPlaying = true;
    ui.musicIntervalId = setInterval(() => {
      ui.musicProgress = (ui.musicProgress + 1) % track.duration;
      const bar = document.getElementById("musicProgressFill");
      const time = document.getElementById("musicProgressTime");
      if (bar) bar.style.width = `${(ui.musicProgress / track.duration) * 100}%`;
      if (time) time.textContent = `${fmtMmSs(ui.musicProgress)} / ${fmtMmSs(track.duration)}`;
    }, 1000);
  }

  window.getCallidusMediaMeta = () => {
    const t = TRACKS[ui.musicTrackIdx];
    return {
      title: t.title,
      artist: t.artist,
      playing: ui.musicPlaying,
      progress: fmtMmSs(ui.musicProgress),
      duration: fmtMmSs(t.duration),
      callActive: Boolean(ui.activeCall),
      callName: ui.activeCall?.name || "",
      callTime: ui.activeCall ? fmtMmSs(ui.activeCall.secs) : "",
      timerRunning: ui.tmRunning,
      timerLeft: fmtMmSs(ui.tmRemaining),
    };
  };

  window.controlCallidusMedia = (action) => {
    if (action === "toggle") {
      if (ui.musicPlaying) stopAmbientAudio();
      else startAmbientAudio(ui.musicTrackIdx);
    } else if (action === "prev") {
      ui.musicTrackIdx = (ui.musicTrackIdx + TRACKS.length - 1) % TRACKS.length;
      ui.musicProgress = 0;
      if (ui.musicPlaying) startAmbientAudio(ui.musicTrackIdx);
    } else if (action === "next") {
      ui.musicTrackIdx = (ui.musicTrackIdx + 1) % TRACKS.length;
      ui.musicProgress = 0;
      if (ui.musicPlaying) startAmbientAudio(ui.musicTrackIdx);
    }
  };

  function fmtMmSs(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function computeSha256Hex(file) {
    try {
      if (window.crypto?.subtle && file?.arrayBuffer) {
        const buf = await file.arrayBuffer();
        const digest = await window.crypto.subtle.digest("SHA-256", buf);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch {
      // Fallback handled below
    }
    const seed = `${file?.name || "app.apk"}:${file?.size || 0}:${Date.now()}`;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
    return Math.abs(h).toString(16).padStart(8, "0").repeat(8).slice(0, 64);
  }

  // Safe arithmetic evaluator (no eval/Function)
  function evalCalc(expr) {
    const cleaned = String(expr || "").replace(/×/g, "*").replace(/÷/g, "/").replace(/[^0-9+\-*/.()% ]/g, "");
    const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()%]/g);
    if (!tokens || !tokens.length) return "0";
    let pos = 0;
    function parsePrimary() {
      const tok = tokens[pos++];
      if (tok === "(") {
        const val = parseExpr();
        if (tokens[pos] === ")") pos++;
        return val;
      }
      if (tok === "-") return -parsePrimary();
      if (tok === "+") return parsePrimary();
      const num = parseFloat(tok);
      return Number.isFinite(num) ? num : 0;
    }
    function parseMulDiv() {
      let left = parsePrimary();
      while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/" || tokens[pos] === "%")) {
        const op = tokens[pos++];
        const right = parsePrimary();
        if (op === "*") left *= right;
        else if (op === "/") left = right === 0 ? NaN : left / right;
        else left = left / 100;
      }
      return left;
    }
    function parseExpr() {
      let left = parseMulDiv();
      while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
        const op = tokens[pos++];
        const right = parseMulDiv();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }
    const result = parseExpr();
    if (!Number.isFinite(result)) return "Error";
    return String(Math.round(result * 1e8) / 1e8);
  }

  function renderTabs(items, activeId, onChange, el) {
    const bar = el("div", "mini-tabs");
    items.forEach(([id, label]) => {
      const b = el("button", `mini-tab-btn${activeId === id ? " active" : ""}`, label);
      b.type = "button";
      b.onclick = () => onChange(id);
      bar.appendChild(b);
    });
    return bar;
  }

  function renderHardwareGate(label, sensorName, ctx) {
    const { el, openApp } = ctx;
    const box = el("div", "hw-gate");
    box.append(
      el("strong", "", `${label} Blocked`),
      el("p", "muted-note", `The global ${sensorName} hardware kill-switch is turned off to prevent covert capture.`)
    );
    const go = el("button", "btn btn-primary btn-compact", "Open Shield Controls");
    go.type = "button";
    go.onclick = () => openApp("shield");
    box.appendChild(go);
    return box;
  }

  function renderPhotoArt(photo) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("class", "photo-svg");
    const [c1, c2, c3] = photo.palette || ["#0f172a", "#1e3a5f", "#34d399"];
    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("width", "120");
    rect.setAttribute("height", "120");
    rect.setAttribute("fill", c1);
    const sun = document.createElementNS(ns, "circle");
    sun.setAttribute("cx", "82");
    sun.setAttribute("cy", "34");
    sun.setAttribute("r", "16");
    sun.setAttribute("fill", c3);
    sun.setAttribute("opacity", "0.75");
    const ridge1 = document.createElementNS(ns, "polygon");
    ridge1.setAttribute("points", "0,120 0,78 36,52 78,86 120,62 120,120");
    ridge1.setAttribute("fill", c2);
    const ridge2 = document.createElementNS(ns, "polygon");
    ridge2.setAttribute("points", "0,120 0,94 46,74 92,98 120,84 120,120");
    ridge2.setAttribute("fill", c1);
    ridge2.setAttribute("opacity", "0.7");
    svg.append(rect, sun, ridge1, ridge2);
    return svg;
  }

  function renderVectorMap(bookmarks, selectedId, onSelect) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 320 190");
    svg.setAttribute("class", "map-svg");

    const bg = document.createElementNS(ns, "rect");
    bg.setAttribute("width", "320");
    bg.setAttribute("height", "190");
    bg.setAttribute("fill", "var(--surface)");
    svg.appendChild(bg);

    for (let x = 28; x < 320; x += 42) {
      const l = document.createElementNS(ns, "line");
      l.setAttribute("x1", String(x));
      l.setAttribute("y1", "0");
      l.setAttribute("x2", String(x + 12));
      l.setAttribute("y2", "190");
      l.setAttribute("stroke", "var(--border)");
      l.setAttribute("stroke-width", "1.5");
      svg.appendChild(l);
    }
    for (let y = 26; y < 190; y += 36) {
      const l = document.createElementNS(ns, "line");
      l.setAttribute("x1", "0");
      l.setAttribute("y1", String(y));
      l.setAttribute("x2", "320");
      l.setAttribute("y2", String(y - 6));
      l.setAttribute("stroke", "var(--border)");
      l.setAttribute("stroke-width", "1.5");
      svg.appendChild(l);
    }

    const river = document.createElementNS(ns, "path");
    river.setAttribute("d", "M 0 130 Q 95 95 160 112 T 320 74");
    river.setAttribute("fill", "none");
    river.setAttribute("stroke", "rgba(56, 189, 248, 0.35)");
    river.setAttribute("stroke-width", "14");
    svg.appendChild(river);

    if (bookmarks.length >= 2) {
      const a = bookmarks[0];
      const b = bookmarks.find((p) => p.id === selectedId) || bookmarks[1];
      if (a.id !== b.id) {
        const route = document.createElementNS(ns, "line");
        route.setAttribute("x1", String((a.x / 100) * 320));
        route.setAttribute("y1", String((a.y / 100) * 190));
        route.setAttribute("x2", String((b.x / 100) * 320));
        route.setAttribute("y2", String((b.y / 100) * 190));
        route.setAttribute("stroke", "var(--oui-blue)");
        route.setAttribute("stroke-width", "2");
        route.setAttribute("stroke-dasharray", "5 4");
        svg.appendChild(route);
      }
    }

    bookmarks.forEach((bm) => {
      const cx = (bm.x / 100) * 320;
      const cy = (bm.y / 100) * 190;
      const active = bm.id === selectedId;
      const g = document.createElementNS(ns, "g");
      g.style.cursor = "pointer";
      g.onclick = () => onSelect(bm.id);
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", String(cx));
      c.setAttribute("cy", String(cy));
      c.setAttribute("r", active ? "7" : "5");
      c.setAttribute("fill", active ? "var(--oui-blue)" : "var(--text-secondary)");
      const lbl = document.createElementNS(ns, "text");
      lbl.setAttribute("x", String(cx));
      lbl.setAttribute("y", String(cy - 10));
      lbl.setAttribute("text-anchor", "middle");
      lbl.setAttribute("font-size", "9");
      lbl.setAttribute("fill", "var(--text)");
      lbl.textContent = bm.name;
      g.append(c, lbl);
      svg.appendChild(g);
    });

    return svg;
  }

  function startCall(name, number, ctx) {
    if (ui.activeCall?.timerId) clearInterval(ui.activeCall.timerId);
    ui.activeCall = {
      name: name || number,
      number,
      secs: 0,
      muted: false,
      speaker: false,
      timerId: setInterval(() => {
        if (!ui.activeCall) return;
        ui.activeCall.secs += 1;
        const timerEl = document.getElementById("activeCallTimer");
        if (timerEl) timerEl.textContent = fmtMmSs(ui.activeCall.secs);
      }, 1000),
    };
    ctx.openApp("phone");
  }

  async function endCall(ctx) {
    if (!ui.activeCall) return;
    const call = ui.activeCall;
    clearInterval(call.timerId);
    ui.activeCall = null;
    try {
      ctx.applyState(
        await ctx.apiRequest("/api/phone/call", {
          method: "POST",
          body: JSON.stringify({ name: call.name, number: call.number, duration: fmtMmSs(call.secs) }),
        })
      );
    } catch {
      // ignore offline
    }
    ctx.openApp("phone");
  }

  function renderAndroidRunner(pkgId, body, titleEl, metaEl, ctx) {
    const { osState, el, apiRequest, applyState, openApp } = ctx;
    const app = (osState.phone?.installedAndroidApps || []).find((a) => a.id === pkgId);
    if (!app) {
      titleEl.textContent = "App Not Found";
      metaEl.textContent = "Removed";
      body.appendChild(el("p", "muted-note", "This Android package was uninstalled or wiped from ephemeral RAM."));
      const back = el("button", "btn btn-primary btn-compact", "Open Play Store");
      back.type = "button";
      back.onclick = () => openApp("playstore");
      body.appendChild(back);
      return true;
    }

    titleEl.textContent = app.name;
    metaEl.textContent = `${app.isolated ? "Sandboxed" : "Standard"} · v${app.version}`;

    const hero = el("div", "android-runner-hero");
    const icon = el("div", "store-app-icon", app.name.slice(0, 1).toUpperCase());
    icon.style.background = app.color || "#0ea5e9";
    const info = el("div", "store-app-info");
    info.append(
      el("strong", "", app.name),
      el("small", "", `${app.packageName} · ${app.source}`)
    );
    hero.append(icon, info);
    body.appendChild(hero);

    if (app.stripTrackers && app.trackers > 0) {
      body.appendChild(
        el("div", "android-banner-shield", `Callidus Guard active · ${app.trackersBlocked || app.trackers} tracker requests blocked`)
      );
    }
    if (!app.permissions.net) {
      body.appendChild(
        el("div", "android-banner-offline", "Offline sandbox: network egress blocked by Callidus Firewall")
      );
    }

    body.appendChild(
      renderTabs(
        [
          ["app", "Run App"],
          ["perms", "Sandbox & Perms"],
        ],
        ui.androidAppTab,
        (id) => {
          ui.androidAppTab = id;
          openApp(`android:${pkgId}`);
        },
        el
      )
    );

    if (ui.androidAppTab === "perms") {
      const card = el("div", "section-block");
      card.appendChild(el("div", "section-title", "Runtime Android Permissions"));
      [
        ["net", "Network Access", "Routes through Mixnet when enabled"],
        ["camera", "Camera", osState.sensors.camera ? "Hardware allowed" : "Gated by Shield Kill-Switch"],
        ["mic", "Microphone", osState.sensors.mic ? "Hardware allowed" : "Gated by Shield Kill-Switch"],
        ["location", "Location / GPS", osState.sensors.location ? "Hardware allowed" : "Gated by Shield Kill-Switch"],
      ].forEach(([key, lbl, sub]) => {
        const row = el("div", "row");
        const inf = el("div", "row-label");
        inf.append(el("span", "", lbl), el("small", "", sub));
        const btn = el("button", `toggle-btn${app.permissions[key] ? " safe" : ""}`, app.permissions[key] ? "Allowed" : "Denied");
        btn.type = "button";
        btn.onclick = async () => {
          applyState(
            await apiRequest(`/api/phone/android-app/${encodeURIComponent(app.id)}/perm`, {
              method: "POST",
              body: JSON.stringify({ perm: key }),
            })
          );
          openApp(`android:${pkgId}`);
        };
        row.append(inf, btn);
        card.appendChild(row);
      });

      const trRow = el("div", "row");
      const trInfo = el("div", "row-label");
      trInfo.append(el("span", "", "Strip Trackers & Telemetry"), el("small", "", `${app.trackers} SDK tracker(s) detected in manifest`));
      const trBtn = el("button", `toggle-btn${app.stripTrackers ? " safe" : " warn"}`, app.stripTrackers ? "Stripped" : "Exposed");
      trBtn.type = "button";
      trBtn.onclick = async () => {
        applyState(
          await apiRequest(`/api/phone/android-app/${encodeURIComponent(app.id)}/perm`, {
            method: "POST",
            body: JSON.stringify({ perm: "stripTrackers" }),
          })
        );
        openApp(`android:${pkgId}`);
      };
      trRow.append(trInfo, trBtn);
      card.appendChild(trRow);
      body.appendChild(card);

      const uninst = el("button", "btn btn-danger btn-block", `Uninstall & Wipe ${app.name}`);
      uninst.type = "button";
      uninst.onclick = async () => {
        applyState(await apiRequest(`/api/phone/android-app/${encodeURIComponent(app.id)}`, { method: "DELETE" }));
        openApp("playstore");
      };
      body.appendChild(uninst);
      return true;
    }

    // Interactive app view based on app kind
    const content = app.sampleContent || { kind: "apk", items: ["App running inside isolated UserSandbox."] };
    const card = el("div", "section-block");
    if (content.kind === "chat") {
      card.appendChild(el("div", "section-title", "Messages"));
      if (!ui.androidChats[app.id]) ui.androidChats[app.id] = [...content.items];
      ui.androidChats[app.id].forEach((msg) => {
        const line = el("div", "android-feed-item", msg);
        line.style.marginBottom = "8px";
        card.appendChild(line);
      });
      const form = el("div", "composer-row");
      const inp = el("input", "text-input");
      inp.placeholder = `Message in ${app.name}...`;
      const send = el("button", "btn btn-primary btn-compact", "Send");
      send.type = "button";
      send.onclick = () => {
        if (!inp.value.trim()) return;
        ui.androidChats[app.id].push(`You: ${inp.value.trim()}`);
        openApp(`android:${pkgId}`);
      };
      form.append(inp, send);
      card.appendChild(form);
    } else if (content.kind === "media") {
      card.appendChild(el("div", "section-title", "Now Playing · Sandboxed Audio"));
      content.items.forEach((it) => {
        const row = el("div", "row");
        row.appendChild(el("span", "", it));
        const pbtn = el("button", "toggle-btn safe", ui.musicPlaying ? "Pause" : "Play");
        pbtn.type = "button";
        pbtn.onclick = () => {
          window.controlCallidusMedia("toggle");
          openApp(`android:${pkgId}`);
        };
        row.appendChild(pbtn);
        card.appendChild(row);
      });
    } else if (content.kind === "notes") {
      card.appendChild(el("div", "section-title", "Local Notes"));
      content.items.forEach((it) => {
        const d = el("div", "android-feed-item", it);
        d.style.marginBottom = "6px";
        card.appendChild(d);
      });
      const ta = el("textarea");
      ta.rows = 3;
      ta.style.marginTop = "8px";
      ta.placeholder = "Scratchpad stored locally in sandbox...";
      ta.value = ui.androidNotes[app.id] || "";
      ta.oninput = () => {
        ui.androidNotes[app.id] = ta.value;
      };
      card.appendChild(ta);
    } else if (content.kind === "browser") {
      card.appendChild(el("div", "section-title", "Sandboxed Browser"));
      const form = el("div", "composer-row");
      const urlIn = el("input", "text-input");
      urlIn.value = "https://duckduckgo.com/?q=callidus";
      const go = el("button", "btn btn-primary btn-compact", "Go");
      go.type = "button";
      const status = el("p", "muted-note", "All URLs stripped of tracking params before egress.");
      status.style.marginTop = "8px";
      go.onclick = async () => {
        if (!app.permissions.net) {
          status.textContent = "Blocked: enable Network in Sandbox & Perms tab.";
          return;
        }
        const res = await apiRequest("/api/sanitize", { method: "POST", body: JSON.stringify({ text: urlIn.value }) });
        status.textContent = `Routed clean URL: ${res.cleaned} (${res.removed.length} stripped)`;
      };
      form.append(urlIn, go);
      card.append(form, status);
    } else {
      card.appendChild(el("div", "section-title", app.category === "APK Sideload" ? "APK Runtime Verification" : "Feed"));
      content.items.forEach((it) => {
        const d = el("div", "android-feed-item", it);
        d.style.marginBottom = "8px";
        card.appendChild(d);
      });
    }
    body.appendChild(card);

    const launchBtn = el("button", "btn btn-secondary btn-compact btn-block", "Simulate Tracker Audit Refresh");
    launchBtn.type = "button";
    launchBtn.onclick = async () => {
      const res = await apiRequest(`/api/phone/android-app/${encodeURIComponent(app.id)}/launch`, { method: "POST" });
      applyState(res.status);
      openApp(`android:${pkgId}`);
    };
    body.appendChild(launchBtn);
    return true;
  }

  function renderPlayStore(body, titleEl, metaEl, ctx) {
    const { osState, el, apiRequest, applyState, openApp } = ctx;
    const phone = osState.phone;
    titleEl.textContent = "Play Store";
    metaEl.textContent = phone.sandboxedPlayEnabled ? "Sandboxed GMS" : "Disabled";

    const gmsCard = el("div", "section-block");
    const gmsRow = el("div", "row");
    const gmsInfo = el("div", "row-label");
    gmsInfo.append(
      el("span", "", "Sandboxed Play Services"),
      el("small", "", "Runs unprivileged · zero root · synthetic device ID")
    );
    const gmsBtn = el(
      "button",
      `toggle-btn${phone.sandboxedPlayEnabled ? " safe" : ""}`,
      phone.sandboxedPlayEnabled ? "Active" : "Off"
    );
    gmsBtn.type = "button";
    gmsBtn.onclick = async () => {
      applyState(await apiRequest("/api/phone/playstore/toggle-gms", { method: "POST" }));
      openApp("playstore");
    };
    gmsRow.append(gmsInfo, gmsBtn);
    gmsCard.appendChild(gmsRow);

    const slRow = el("div", "row");
    const slInfo = el("div", "row-label");
    slInfo.append(
      el("span", "", "APK Sideloading"),
      el("small", "", "Enforces SHA-256 & static tracker audit")
    );
    const slBtn = el(
      "button",
      `toggle-btn${phone.apkSideloadEnabled ? " safe" : ""}`,
      phone.apkSideloadEnabled ? "Enabled" : "Locked"
    );
    slBtn.type = "button";
    slBtn.onclick = async () => {
      applyState(await apiRequest("/api/phone/playstore/toggle-sideload", { method: "POST" }));
      openApp("playstore");
    };
    slRow.append(slInfo, slBtn);
    gmsCard.appendChild(slRow);
    body.appendChild(gmsCard);

    body.appendChild(
      renderTabs(
        [
          ["catalog", "Play Store"],
          ["apk", "Sideload APK"],
          ["installed", `Installed (${(phone.installedAndroidApps || []).length})`],
        ],
        ui.playTab,
        (id) => {
          ui.playTab = id;
          ui.pendingInstall = null;
          openApp("playstore");
        },
        el
      )
    );

    const installedIds = new Set((phone.installedAndroidApps || []).map((a) => a.id));

    if (ui.playTab === "catalog") {
      if (!phone.sandboxedPlayEnabled) {
        body.appendChild(
          el("div", "android-banner-offline", "Sandboxed Play Services is off. Enable it above or sideload APKs directly without Google.")
        );
        return true;
      }

      if (ui.pendingInstall) {
        const entry = ui.pendingInstall;
        const permState = {
          net: entry.permissions.includes("net"),
          camera: false,
          mic: false,
          location: false,
          stripTrackers: true,
        };
        const sheet = el("div", "apk-audit-sheet");
        sheet.append(
          el("div", "section-title", `Install ${entry.name} (v${entry.version})`),
          el(
            "p",
            "muted-note",
            `${entry.developer} · ${entry.size} · ${entry.trackers > 0 ? `${entry.trackers} tracker SDKs detected (auto-stripping recommended)` : "0 known trackers"}`
          )
        );
        const stripRow = el("div", "row");
        stripRow.appendChild(el("span", "", "Strip Trackers & Telemetry"));
        const stripBtn = el("button", "toggle-btn safe", "On");
        stripBtn.type = "button";
        stripBtn.onclick = () => {
          permState.stripTrackers = !permState.stripTrackers;
          stripBtn.className = `toggle-btn${permState.stripTrackers ? " safe" : " warn"}`;
          stripBtn.textContent = permState.stripTrackers ? "On" : "Off";
        };
        stripRow.appendChild(stripBtn);
        sheet.appendChild(stripRow);

        entry.permissions.forEach((p) => {
          const r = el("div", "row");
          r.appendChild(el("span", "", `Permission: ${p}`));
          const pb = el("button", `toggle-btn${permState[p] ? " safe" : ""}`, permState[p] ? "Allow" : "Deny");
          pb.type = "button";
          pb.onclick = () => {
            permState[p] = !permState[p];
            pb.className = `toggle-btn${permState[p] ? " safe" : ""}`;
            pb.textContent = permState[p] ? "Allow" : "Deny";
          };
          r.appendChild(pb);
          sheet.appendChild(r);
        });

        const acts = el("div", "btn-row");
        const cancel = el("button", "btn btn-secondary btn-compact", "Cancel");
        cancel.type = "button";
        cancel.onclick = () => {
          ui.pendingInstall = null;
          openApp("playstore");
        };
        const confirm = el("button", "btn btn-primary btn-compact", "Install Sandboxed");
        confirm.type = "button";
        confirm.style.flex = "1";
        confirm.onclick = async () => {
          applyState(
            await apiRequest("/api/phone/playstore/install", {
              method: "POST",
              body: JSON.stringify({
                appId: entry.id,
                stripTrackers: permState.stripTrackers,
                isolated: true,
                permissions: {
                  net: permState.net,
                  camera: permState.camera,
                  mic: permState.mic,
                  location: permState.location,
                },
              }),
            })
          );
          ui.pendingInstall = null;
          ui.playTab = "installed";
          openApp("playstore");
        };
        acts.append(cancel, confirm);
        sheet.appendChild(acts);
        body.appendChild(sheet);
        return true;
      }

      const listWrap = el("div", "section-block");
      listWrap.style.display = "flex";
      listWrap.style.flexDirection = "column";
      listWrap.style.gap = "10px";
      listWrap.style.background = "transparent";
      listWrap.style.border = "none";
      listWrap.style.padding = "0";

      const renderCatalogRows = () => {
        while (listWrap.firstChild) listWrap.removeChild(listWrap.firstChild);
        const q = ui.playQuery.trim().toLowerCase();
        const items = (phone.playCatalog || []).filter(
          (a) => !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || a.developer.toLowerCase().includes(q)
        );
        if (!items.length) {
          listWrap.appendChild(el("p", "muted-note", "No matching Android apps."));
          return;
        }
        items.forEach((a) => {
          const card = el("div", "store-app-card");
          const top = el("div", "store-app-top");
          const ic = el("div", "store-app-icon", a.name.slice(0, 1).toUpperCase());
          ic.style.background = a.color;
          const inf = el("div", "store-app-info");
          inf.append(el("strong", "", a.name), el("small", "", `${a.developer} · ${a.size} · ★ ${a.rating}`));
          const isInst = installedIds.has(a.id);
          const act = el("button", `toggle-btn${isInst ? " blue" : " safe"}`, isInst ? "Open" : "Install");
          act.type = "button";
          act.onclick = () => {
            if (isInst) {
              ui.androidAppTab = "app";
              openApp(`android:${a.id}`);
            } else {
              ui.pendingInstall = a;
              openApp("playstore");
            }
          };
          top.append(ic, inf, act);
          card.append(
            top,
            el("div", "store-meta-line", a.summary),
            el(
              "div",
              `store-meta-line ${a.trackers === 0 ? "store-meta-safe" : "store-meta-warn"}`,
              a.trackers === 0 ? "0 trackers · privacy-friendly" : `${a.trackers} tracker(s) detected · auto-stripped in Callidus sandbox`
            )
          );
          listWrap.appendChild(card);
        });
      };

      const search = el("input", "text-input finder-input");
      search.placeholder = "Search Play Store (Signal, Spotify, WhatsApp...)";
      search.value = ui.playQuery;
      search.oninput = () => {
        ui.playQuery = search.value;
        renderCatalogRows();
      };
      body.appendChild(search);
      renderCatalogRows();
      body.appendChild(listWrap);
      return true;
    }

    if (ui.playTab === "apk") {
      if (!phone.apkSideloadEnabled) {
        body.appendChild(el("div", "android-banner-offline", "APK sideloading is locked. Enable it above to install local .apk packages."));
        return true;
      }

      const drop = el("div", "apk-dropzone");
      drop.append(
        el("strong", "", "Install Local .apk File"),
        el("p", "muted-note", "Runs client-side SHA-256 hashing & permission audit before sandboxing.")
      );
      const fileInput = el("input", "apk-file-input");
      fileInput.type = "file";
      fileInput.accept = ".apk,application/vnd.android.package-archive";
      fileInput.onchange = async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        const hash = await computeSha256Hex(file);
        ui.pendingApk = {
          fileName: file.name,
          name: file.name.replace(/\.apk$/i, ""),
          packageName: `local.apk.${file.name.replace(/\.apk$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "") || "sideload"}`,
          version: "1.0.0",
          size: `${Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)} MB`,
          sha256: hash,
          trackers: 2,
          signed: false,
          color: "#0ea5e9",
          permissions: ["net", "camera"],
        };
        openApp("playstore");
      };
      drop.appendChild(fileInput);
      body.appendChild(drop);

      if (ui.pendingApk) {
        const apk = ui.pendingApk;
        const pGrant = { net: true, camera: false, mic: false, location: false, stripTrackers: true };
        const audit = el("div", "apk-audit-sheet");
        audit.append(
          el("div", "section-title", `APK Security Audit · ${apk.name}`),
          el("div", "kv-line", `Pkg: ${apk.packageName} · v${apk.version} (${apk.size})`),
          el("div", "kv-line", `SHA-256: ${apk.sha256.slice(0, 18)}…${apk.sha256.slice(-8)}`),
          el(
            "p",
            `store-meta-line ${apk.signed ? "store-meta-safe" : "store-meta-warn"}`,
            `${apk.signed ? "Signature verified" : "Unsigned local APK — enforced UserSandbox"} · ${apk.trackers} tracker(s) flagged`
          )
        );
        const acts = el("div", "btn-row");
        const cancel = el("button", "btn btn-secondary btn-compact", "Discard");
        cancel.type = "button";
        cancel.onclick = () => {
          ui.pendingApk = null;
          openApp("playstore");
        };
        const go = el("button", "btn btn-primary btn-compact", "Install APK Sandboxed");
        go.type = "button";
        go.style.flex = "1";
        go.onclick = async () => {
          applyState(
            await apiRequest("/api/phone/apk/install", {
              method: "POST",
              body: JSON.stringify({
                fileName: apk.fileName,
                name: apk.name,
                packageName: apk.packageName,
                version: apk.version,
                size: apk.size,
                sha256: apk.sha256,
                trackers: apk.trackers,
                signed: apk.signed,
                color: apk.color,
                stripTrackers: pGrant.stripTrackers,
                isolated: true,
                permissions: {
                  net: pGrant.net,
                  camera: pGrant.camera,
                  mic: pGrant.mic,
                  location: pGrant.location,
                },
              }),
            })
          );
          ui.pendingApk = null;
          ui.playTab = "installed";
          openApp("playstore");
        };
        acts.append(cancel, go);
        audit.appendChild(acts);
        body.appendChild(audit);
      }

      const samplesHead = el("div", "section-title", "Verified & Test Sample APKs");
      body.appendChild(samplesHead);
      (phone.sampleApks || []).forEach((s) => {
        const card = el("div", "store-app-card");
        const top = el("div", "store-app-top");
        const ic = el("div", "store-app-icon", s.name.slice(0, 1).toUpperCase());
        ic.style.background = s.color;
        const inf = el("div", "store-app-info");
        inf.append(el("strong", "", s.name), el("small", "", `${s.fileName} · ${s.size}`));
        const isInst = installedIds.has(s.packageName);
        const btn = el("button", `toggle-btn${isInst ? " blue" : " safe"}`, isInst ? "Open" : "Scan & Install");
        btn.type = "button";
        btn.onclick = async () => {
          if (isInst) {
            ui.androidAppTab = "app";
            openApp(`android:${s.packageName}`);
          } else {
            const hash = await computeSha256Hex({ name: s.fileName, size: 1024 });
            ui.pendingApk = { ...s, sha256: hash };
            openApp("playstore");
          }
        };
        top.append(ic, inf, btn);
        card.append(top, el("div", "store-meta-line", s.summary));
        body.appendChild(card);
      });
      return true;
    }

    // Installed tab
    const installed = phone.installedAndroidApps || [];
    if (!installed.length) {
      body.appendChild(el("p", "muted-note", "No Android or APK apps installed yet. Install from Play Store or Sideload APK."));
      return true;
    }
    installed.forEach((a) => {
      const card = el("div", "store-app-card");
      const top = el("div", "store-app-top");
      const ic = el("div", "store-app-icon", a.name.slice(0, 1).toUpperCase());
      ic.style.background = a.color || "#0ea5e9";
      const inf = el("div", "store-app-info");
      inf.append(el("strong", "", a.name), el("small", "", `${a.source} · v${a.version}`));
      const openBtn = el("button", "toggle-btn blue", "Open");
      openBtn.type = "button";
      openBtn.onclick = async () => {
        await apiRequest(`/api/phone/android-app/${encodeURIComponent(a.id)}/launch`, { method: "POST" });
        ui.androidAppTab = "app";
        openApp(`android:${a.id}`);
      };
      top.append(ic, inf, openBtn);
      const subRow = el("div", "btn-row");
      const pBtn = el("button", "cmd-chip", "Permissions");
      pBtn.type = "button";
      pBtn.onclick = () => {
        ui.androidAppTab = "perms";
        openApp(`android:${a.id}`);
      };
      const rmBtn = el("button", "deny-link", "Uninstall");
      rmBtn.type = "button";
      rmBtn.onclick = async () => {
        applyState(await apiRequest(`/api/phone/android-app/${encodeURIComponent(a.id)}`, { method: "DELETE" }));
        openApp("playstore");
      };
      subRow.append(pBtn, rmBtn);
      card.append(top, subRow);
      body.appendChild(card);
    });
    return true;
  }

  function renderEverydayApp(appId, body, titleEl, metaEl, ctx) {
    const { osState, el, apiRequest, applyState, openApp } = ctx;
    const phone = osState.phone;
    if (!phone) return false;

    if (appId.startsWith("android:")) {
      return renderAndroidRunner(appId.slice("android:".length), body, titleEl, metaEl, ctx);
    }

    if (appId === "playstore") {
      return renderPlayStore(body, titleEl, metaEl, ctx);
    }

    // 1. PHONE
    if (appId === "phone") {
      titleEl.textContent = "Phone";
      metaEl.textContent = osState.radios.basebandIsolated ? "VoIP Mixnet" : "Cellular";

      if (ui.activeCall) {
        const view = el("div", "call-active");
        view.append(
          el("div", "call-status", osState.radios.basebandIsolated ? "Encrypted VoIP over Mixnet" : "Standard Cellular Call"),
          el("div", "call-name", ui.activeCall.name),
          el("div", "call-num mono", ui.activeCall.number)
        );
        const timer = el("div", "call-timer mono tabular", fmtMmSs(ui.activeCall.secs));
        timer.id = "activeCallTimer";
        view.appendChild(timer);

        const ctrls = el("div", "call-ctrls");
        const mute = el("button", `btn btn-secondary${ui.activeCall.muted ? " btn-on" : ""}`, ui.activeCall.muted ? "Muted" : "Mute");
        mute.type = "button";
        mute.onclick = () => {
          ui.activeCall.muted = !ui.activeCall.muted;
          openApp("phone");
        };
        const spk = el("button", `btn btn-secondary${ui.activeCall.speaker ? " btn-on" : ""}`, ui.activeCall.speaker ? "Speaker On" : "Speaker");
        spk.type = "button";
        spk.onclick = () => {
          ui.activeCall.speaker = !ui.activeCall.speaker;
          openApp("phone");
        };
        ctrls.append(mute, spk);
        view.appendChild(ctrls);

        const hang = el("button", "btn btn-danger btn-block", "End Call");
        hang.type = "button";
        hang.style.marginTop = "16px";
        hang.onclick = () => endCall(ctx);
        view.appendChild(hang);
        body.appendChild(view);
        return true;
      }

      body.appendChild(
        renderTabs(
          [
            ["keypad", "Keypad"],
            ["recents", "Recents"],
            ["favs", "Favorites"],
          ],
          ui.phoneTab,
          (id) => {
            ui.phoneTab = id;
            openApp("phone");
          },
          el
        )
      );

      if (ui.phoneTab === "keypad") {
        const display = el("div", "dial-display mono tabular", ui.dialNumber || "Enter number");
        if (!ui.dialNumber) display.classList.add("muted");
        body.appendChild(display);

        const pad = el("div", "dial-pad");
        ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].forEach((k) => {
          const b = el("button", "", k);
          b.type = "button";
          b.onclick = () => {
            if (ui.dialNumber.length < 18) {
              ui.dialNumber += k;
              openApp("phone");
            }
          };
          pad.appendChild(b);
        });
        body.appendChild(pad);

        const row = el("div", "btn-row");
        const del = el("button", "btn btn-secondary", "Delete");
        del.type = "button";
        del.onclick = () => {
          ui.dialNumber = ui.dialNumber.slice(0, -1);
          openApp("phone");
        };
        const callBtn = el("button", "btn btn-primary", "Call");
        callBtn.type = "button";
        callBtn.style.flex = "1";
        callBtn.onclick = () => {
          const num = ui.dialNumber || "+41 44 555 0142";
          const match = phone.contacts.find((c) => c.number.replace(/\s+/g, "") === num.replace(/\s+/g, ""));
          startCall(match?.name || num, num, ctx);
        };
        row.append(del, callBtn);
        body.appendChild(row);
      } else if (ui.phoneTab === "recents") {
        const card = el("div", "section-block");
        if (!phone.calls.length) card.appendChild(el("p", "muted-note", "No recent calls."));
        phone.calls.forEach((c) => {
          const row = el("div", "row");
          const info = el("div", "row-label");
          info.append(
            el("span", "", c.name),
            el("small", "", `${c.direction} · ${c.duration} · ${c.time}${c.encrypted ? " · E2EE" : ""}`)
          );
          const cb = el("button", "toggle-btn safe", "Call");
          cb.type = "button";
          cb.onclick = () => startCall(c.name, c.number, ctx);
          row.append(info, cb);
          card.appendChild(row);
        });
        body.appendChild(card);
      } else {
        const card = el("div", "section-block");
        phone.contacts
          .filter((c) => c.favorite)
          .forEach((c) => {
            const row = el("div", "row");
            const info = el("div", "row-label");
            info.append(el("span", "", c.name), el("small", "", c.number));
            const cb = el("button", "toggle-btn safe", "Call");
            cb.type = "button";
            cb.onclick = () => startCall(c.name, c.number, ctx);
            row.append(info, cb);
            card.appendChild(row);
          });
        body.appendChild(card);
      }
      return true;
    }

    // 2. MESSAGES (Hardened E2EE with Self-Destruct Timers & Safety Numbers)
    if (appId === "messages") {
      titleEl.textContent = "Messages";
      metaEl.textContent = "E2EE";

      if (ui.activeThread) {
        const thread = phone.threads.find((t) => t.id === ui.activeThread);
        if (!thread) {
          ui.activeThread = null;
        } else {
          // Top Header & Info Strip
          const top = el("div", "inline-head");
          const back = el("button", "deny-link", "← Threads");
          back.type = "button";
          back.style.color = "var(--text-secondary)";
          back.onclick = () => {
            ui.activeThread = null;
            openApp("messages");
          };
          top.append(back, el("strong", "", thread.contact));
          body.appendChild(top);

          const strip = el("div", "e2ee-header-strip");
          const verifiedOk = Boolean(thread.verifiedSafetyNumbers);
          const safeBtn = el("button", `btn ${verifiedOk ? "btn-primary" : "btn-secondary"}`, verifiedOk ? "🛡️ Safety Numbers Verified" : "⚠️ Verify Safety Numbers");
          safeBtn.type = "button";
          safeBtn.style.fontSize = "10px";
          safeBtn.onclick = async () => {
            applyState(await apiRequest("/api/phone/message/verify-safety", { method: "POST", body: JSON.stringify({ contact: thread.contact }) }));
            openApp("messages");
          };

          const timerSel = el("select");
          timerSel.style.width = "95px";
          timerSel.style.fontSize = "10px";
          [
            [0, "Timer: Off"],
            [10, "10s Burn"],
            [30, "30s Burn"],
            [60, "1m Burn"],
            [300, "5m Burn"],
          ].forEach(([sec, lbl]) => {
            const opt = el("option", "", lbl);
            opt.value = String(sec);
            if (Number(thread.disappearingTimer || 0) === sec) opt.selected = true;
            timerSel.appendChild(opt);
          });
          timerSel.onchange = async () => {
            applyState(
              await apiRequest("/api/phone/message/timer", {
                method: "POST",
                body: JSON.stringify({ contact: thread.contact, timer: Number(timerSel.value) }),
              })
            );
            openApp("messages");
          };

          strip.append(safeBtn, timerSel);
          body.appendChild(strip);

          // Safety Numbers Modal / Sheet if clicked
          if (thread.showSafetyModal) {
            const modal = el("div", "safety-modal-sheet");
            modal.appendChild(el("div", "section-title", `Safety Fingerprint for ${thread.contact}`));
            modal.appendChild(el("p", "muted-note", "Verify these numbers out-of-band to ensure zero MITM interception."));
            const numBlock = el("div", "safety-number-block", thread.safetyFingerprint || "34091 88412 90145 22910 88412 30192");
            modal.appendChild(numBlock);
            const closeM = el("button", "btn btn-secondary btn-block", "Close Fingerprint");
            closeM.type = "button";
            closeM.onclick = () => {
              thread.showSafetyModal = false;
              openApp("messages");
            };
            modal.appendChild(closeM);
            body.appendChild(modal);
          }

          // Message List
          const list = el("div", "msg-list");
          (thread.items || []).forEach((m) => {
            const bubble = el("div", `msg-bubble ${m.from}`);
            const textEl = el("div", "", m.text);
            const metaRow = el("div", "");
            metaRow.style.display = "flex";
            metaRow.style.alignItems = "center";
            metaRow.style.justifyContent = "space-between";
            metaRow.style.marginTop = "2px";
            metaRow.style.fontSize = "9.5px";
            metaRow.style.opacity = "0.8";

            const timeSpan = el("span", "", `${m.time} · Ratchet ${m.ratchetKey || "#482"}`);
            metaRow.appendChild(timeSpan);

            if (m.burnAt && m.burnAt > Date.now()) {
              const leftSec = Math.max(1, Math.ceil((m.burnAt - Date.now()) / 1000));
              const burnBadge = el("span", "burn-timer-badge expiring", `🔥 ${leftSec}s`);
              metaRow.appendChild(burnBadge);

              setTimeout(async () => {
                await apiRequest("/api/phone/message/burn", { method: "POST", body: JSON.stringify({ contact: thread.contact, messageId: m.id }) });
                if (ui.activeThread === thread.id) openApp("messages");
              }, leftSec * 1000);
            }

            bubble.append(textEl, metaRow);
            list.appendChild(bubble);
          });
          body.appendChild(list);

          // Composer Form
          const form = el("div", "composer-row");
          const input = el("input", "text-input");
          input.placeholder = "Encrypted E2EE message (Sealed Sender)...";
          const send = el("button", "btn btn-primary btn-compact", "Send");
          send.type = "button";
          send.onclick = async () => {
            if (!input.value.trim()) return;
            try {
              applyState(
                await apiRequest("/api/phone/message", {
                  method: "POST",
                  body: JSON.stringify({
                    contact: thread.contact,
                    text: input.value,
                    expiresIn: thread.disappearingTimer || 0,
                    sealedSender: true,
                  }),
                })
              );
            } catch {
              // decoy read-only
            }
            openApp("messages");
          };
          form.append(input, send);
          body.appendChild(form);
          return true;
        }
      }

      if (!phone.threads.length) body.appendChild(el("p", "muted-note", "No message threads in RAM."));
      phone.threads.forEach((t) => {
        const item = el("button", `list-card${t.unread ? " unread" : ""}`);
        item.type = "button";
        const titleRow = el("div", "");
        titleRow.style.display = "flex";
        titleRow.style.alignItems = "center";
        titleRow.style.justifyContent = "space-between";
        titleRow.append(el("strong", "", t.contact), t.disappearingTimer ? el("span", "burn-timer-badge", `🔥 ${t.disappearingTimer}s`) : el("span", "", ""));
        item.append(titleRow, el("span", "muted-note", t.preview));
        item.onclick = () => {
          ui.activeThread = t.id;
          openApp("messages");
        };
        body.appendChild(item);
      });
      return true;
    }

    // 3. CONTACTS
    if (appId === "contacts") {
      titleEl.textContent = "Contacts";
      metaEl.textContent = "Scoped";

      const listWrap = el("div", "section-block");
      const renderRows = () => {
        while (listWrap.firstChild) listWrap.removeChild(listWrap.firstChild);
        const q = ui.contactQuery.trim().toLowerCase();
        const matches = phone.contacts.filter(
          (c) => !q || c.name.toLowerCase().includes(q) || c.number.includes(q)
        );
        if (!matches.length) {
          listWrap.appendChild(el("p", "muted-note", "No matching contacts."));
          return;
        }
        matches.forEach((c) => {
          const row = el("div", "row");
          const info = el("div", "row-label");
          info.append(el("span", "", c.name), el("small", "", `${c.number}${c.note ? ` · ${c.note}` : ""}`));
          const cb = el("button", "toggle-btn safe", "Call");
          cb.type = "button";
          cb.onclick = () => startCall(c.name, c.number, ctx);
          row.append(info, cb);
          listWrap.appendChild(row);
        });
      };

      const search = el("input", "text-input finder-input");
      search.placeholder = "Search private contacts...";
      search.value = ui.contactQuery;
      search.oninput = () => {
        ui.contactQuery = search.value;
        renderRows();
      };
      body.appendChild(search);

      const addBtn = el("button", "btn btn-secondary btn-compact", ui.addingContact ? "Close Form" : "Add Contact");
      addBtn.type = "button";
      addBtn.onclick = () => {
        ui.addingContact = !ui.addingContact;
        openApp("contacts");
      };
      body.appendChild(addBtn);

      if (ui.addingContact) {
        const form = el("div", "section-block");
        const n = el("input", "text-input");
        n.placeholder = "Full name";
        const num = el("input", "text-input");
        num.placeholder = "Phone number";
        num.style.marginTop = "8px";
        const save = el("button", "btn btn-primary btn-compact btn-block", "Save Contact");
        save.type = "button";
        save.style.marginTop = "8px";
        save.onclick = async () => {
          if (!n.value.trim() || !num.value.trim()) return;
          applyState(
            await apiRequest("/api/phone/contact", {
              method: "POST",
              body: JSON.stringify({ name: n.value, number: num.value }),
            })
          );
          ui.addingContact = false;
          openApp("contacts");
        };
        form.append(n, num, save);
        body.appendChild(form);
      }

      renderRows();
      body.appendChild(listWrap);
      return true;
    }

    // 4. CAMERA (gated by Shield kill-switch)
    if (appId === "camera") {
      titleEl.textContent = "Camera";
      metaEl.textContent = osState.sensors.camera ? "EXIF Auto-Strip" : "Blocked";
      if (!osState.sensors.camera) {
        body.appendChild(renderHardwareGate("Camera", "Camera", ctx));
        return true;
      }
      const finder = el("div", "cam-finder");
      finder.appendChild(el("div", "cam-reticle"));
      finder.appendChild(el("span", "cam-hint mono", "GPS & EXIF stripped automatically"));
      body.appendChild(finder);

      const titleInput = el("input", "text-input");
      titleInput.placeholder = "Photo label (optional)";
      body.appendChild(titleInput);

      const row = el("div", "btn-row");
      const shutter = el("button", "btn btn-primary", "Capture Photo");
      shutter.type = "button";
      shutter.style.flex = "1";
      shutter.onclick = async () => {
        applyState(
          await apiRequest("/api/phone/photo", {
            method: "POST",
            body: JSON.stringify({ title: titleInput.value.trim() || `Photo ${phone.photos.length + 1}` }),
          })
        );
        openApp("photos");
      };
      const gal = el("button", "btn btn-secondary", "Photos");
      gal.type = "button";
      gal.onclick = () => openApp("photos");
      row.append(shutter, gal);
      body.appendChild(row);
      return true;
    }

    // 5. PHOTOS
    if (appId === "photos") {
      titleEl.textContent = "Photos";
      metaEl.textContent = `${phone.photos.length} items`;

      if (ui.selectedPhotoId) {
        const photo = phone.photos.find((p) => p.id === ui.selectedPhotoId);
        if (photo) {
          const back = el("button", "deny-link", "← Gallery");
          back.type = "button";
          back.style.color = "var(--text-secondary)";
          back.style.alignSelf = "flex-start";
          back.onclick = () => {
            ui.selectedPhotoId = null;
            openApp("photos");
          };
          body.appendChild(back);
          const wrap = el("div", "photo-detail");
          wrap.appendChild(renderPhotoArt(photo));
          body.appendChild(wrap);
          body.append(
            el("div", "section-title", photo.title),
            el("p", "muted-note", `${photo.created} · Metadata stripped: ${(photo.removedMeta || []).join(", ") || "Clean"}`)
          );
          const del = el("button", "btn btn-danger btn-compact", "Shred Photo");
          del.type = "button";
          del.onclick = async () => {
            applyState(await apiRequest(`/api/phone/photo/${photo.id}`, { method: "DELETE" }));
            ui.selectedPhotoId = null;
            openApp("photos");
          };
          body.appendChild(del);
          return true;
        }
      }

      if (!phone.photos.length) {
        body.appendChild(el("p", "muted-note", "Gallery empty. Capture a photo in Camera."));
        return true;
      }
      const grid = el("div", "photo-grid");
      phone.photos.forEach((p) => {
        const btn = el("button", "photo-tile");
        btn.type = "button";
        btn.append(renderPhotoArt(p), el("span", "", p.title));
        btn.onclick = () => {
          ui.selectedPhotoId = p.id;
          openApp("photos");
        };
        grid.appendChild(btn);
      });
      body.appendChild(grid);
      return true;
    }

    // 6. MAIL
    if (appId === "mail") {
      titleEl.textContent = "Mail";
      metaEl.textContent = "Encrypted";

      if (ui.composingMail) {
        const to = el("input", "text-input");
        to.placeholder = "Recipient email";
        const subj = el("input", "text-input");
        subj.placeholder = "Subject";
        const txt = el("textarea");
        txt.rows = 6;
        txt.placeholder = "Write message (headers stripped before mixnet relay)...";
        const row = el("div", "btn-row");
        const cancel = el("button", "btn btn-secondary", "Cancel");
        cancel.type = "button";
        cancel.onclick = () => {
          ui.composingMail = false;
          openApp("mail");
        };
        const send = el("button", "btn btn-primary", "Send Encrypted");
        send.type = "button";
        send.style.flex = "1";
        send.onclick = async () => {
          if (!to.value.trim() || !txt.value.trim()) return;
          applyState(
            await apiRequest("/api/phone/mail", {
              method: "POST",
              body: JSON.stringify({ to: to.value, subject: subj.value, body: txt.value }),
            })
          );
          ui.composingMail = false;
          openApp("mail");
        };
        row.append(cancel, send);
        body.append(to, subj, txt, row);
        return true;
      }

      if (ui.activeMailId) {
        const m = phone.mail.find((x) => x.id === ui.activeMailId);
        if (m) {
          const back = el("button", "deny-link", "← Inbox");
          back.type = "button";
          back.style.color = "var(--text-secondary)";
          back.style.alignSelf = "flex-start";
          back.onclick = () => {
            ui.activeMailId = null;
            openApp("mail");
          };
          body.append(
            back,
            el("div", "section-title", m.subject),
            el("p", "muted-note", `${m.from} · ${m.time}`),
            el("div", "diff-box", m.body)
          );
          return true;
        }
      }

      const comp = el("button", "btn btn-primary btn-compact btn-block", "Compose");
      comp.type = "button";
      comp.onclick = () => {
        ui.composingMail = true;
        openApp("mail");
      };
      body.appendChild(comp);

      phone.mail.forEach((m) => {
        const card = el("button", `list-card${m.read ? "" : " unread"}`);
        card.type = "button";
        card.append(el("strong", "", m.subject), el("span", "muted-note", `${m.from} · ${m.time}`));
        card.onclick = async () => {
          ui.activeMailId = m.id;
          applyState(await apiRequest(`/api/phone/mail/${m.id}/read`, { method: "POST" }));
          openApp("mail");
        };
        body.appendChild(card);
      });
      return true;
    }

    // 7. CALENDAR
    if (appId === "calendar") {
      titleEl.textContent = "Calendar";
      metaEl.textContent = "Local Only";

      const base = new Date();
      base.setDate(1);
      base.setMonth(base.getMonth() + ui.calMonthOffset);
      const year = base.getFullYear();
      const month = base.getMonth();
      const monthName = base.toLocaleDateString([], { month: "long", year: "numeric" });

      const nav = el("div", "inline-head");
      const prev = el("button", "deny-link", "←");
      prev.type = "button";
      prev.onclick = () => {
        ui.calMonthOffset -= 1;
        openApp("calendar");
      };
      const next = el("button", "deny-link", "→");
      next.type = "button";
      next.onclick = () => {
        ui.calMonthOffset += 1;
        openApp("calendar");
      };
      nav.append(prev, el("strong", "", monthName), next);
      body.appendChild(nav);

      const grid = el("div", "cal-grid");
      ["S", "M", "T", "W", "T", "F", "S"].forEach((d) => grid.appendChild(el("span", "cal-dow", d)));
      const startDow = base.getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let i = 0; i < startDow; i++) grid.appendChild(el("span", ""));
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const hasEvent = phone.events.some((ev) => ev.date === iso);
        const btn = el(
          "button",
          `cal-day${iso === ui.calSelectedDate ? " active" : ""}${hasEvent ? " has-ev" : ""}`,
          String(d)
        );
        btn.type = "button";
        btn.onclick = () => {
          ui.calSelectedDate = iso;
          openApp("calendar");
        };
        grid.appendChild(btn);
      }
      body.appendChild(grid);

      const evBlock = el("div", "section-block");
      evBlock.appendChild(el("div", "section-title", `Events · ${ui.calSelectedDate}`));
      const dayEvents = phone.events.filter((e) => e.date === ui.calSelectedDate);
      if (!dayEvents.length) evBlock.appendChild(el("p", "muted-note", "No events scheduled."));
      dayEvents.forEach((ev) => {
        const row = el("div", "row");
        const info = el("div", "row-label");
        info.append(el("span", "", ev.title), el("small", "", `${ev.time}${ev.location ? ` · ${ev.location}` : ""}`));
        const del = el("button", "deny-link", "Delete");
        del.type = "button";
        del.onclick = async () => {
          applyState(await apiRequest(`/api/phone/calendar/${ev.id}`, { method: "DELETE" }));
          openApp("calendar");
        };
        row.append(info, del);
        evBlock.appendChild(row);
      });

      const addRow = el("div", "composer-row");
      addRow.style.marginTop = "8px";
      const tIn = el("input", "text-input");
      tIn.placeholder = "New event title...";
      const addEv = el("button", "btn btn-primary btn-compact", "Add");
      addEv.type = "button";
      addEv.onclick = async () => {
        if (!tIn.value.trim()) return;
        applyState(
          await apiRequest("/api/phone/calendar", {
            method: "POST",
            body: JSON.stringify({ title: tIn.value, date: ui.calSelectedDate, time: "12:00" }),
          })
        );
        openApp("calendar");
      };
      addRow.append(tIn, addEv);
      evBlock.appendChild(addRow);
      body.appendChild(evBlock);
      return true;
    }

    // 8. CLOCK
    if (appId === "clock") {
      titleEl.textContent = "Clock";
      metaEl.textContent = "Offline";
      body.appendChild(
        renderTabs(
          [
            ["world", "World"],
            ["alarms", "Alarms"],
            ["stopwatch", "Stopwatch"],
            ["timer", "Timer"],
          ],
          ui.clockTab,
          (id) => {
            ui.clockTab = id;
            openApp("clock");
          },
          el
        )
      );

      const card = el("div", "section-block");
      if (ui.clockTab === "world") {
        const now = new Date();
        [
          ["Local", Intl.DateTimeFormat().resolvedOptions().timeZone],
          ["Zurich", "Europe/Zurich"],
          ["Reykjavik", "Atlantic/Reykjavik"],
          ["Tokyo", "Asia/Tokyo"],
          ["New York", "America/New_York"],
        ].forEach(([label, tz]) => {
          const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: tz });
          const row = el("div", "row");
          row.append(el("span", "", label), el("strong", "mono tabular", timeStr));
          card.appendChild(row);
        });
        body.appendChild(card);
      } else if (ui.clockTab === "alarms") {
        phone.alarms.forEach((al) => {
          const row = el("div", "row");
          const info = el("div", "row-label");
          info.append(el("span", "mono tabular", al.time), el("small", "", `${al.label} · ${al.days}`));
          const tog = el("button", `toggle-btn${al.enabled ? " safe" : ""}`, al.enabled ? "On" : "Off");
          tog.type = "button";
          tog.onclick = async () => {
            applyState(await apiRequest(`/api/phone/alarm/${al.id}/toggle`, { method: "POST" }));
            openApp("clock");
          };
          row.append(info, tog);
          card.appendChild(row);
        });
        body.appendChild(card);
        const add = el("div", "composer-row");
        const t = el("input", "text-input mono");
        t.type = "time";
        t.value = "08:00";
        const btn = el("button", "btn btn-primary btn-compact", "Add");
        btn.type = "button";
        btn.onclick = async () => {
          applyState(
            await apiRequest("/api/phone/alarm", {
              method: "POST",
              body: JSON.stringify({ time: t.value || "08:00", label: "Custom alarm" }),
            })
          );
          openApp("clock");
        };
        add.append(t, btn);
        body.appendChild(add);
      } else if (ui.clockTab === "stopwatch") {
        const read = el("div", "big-readout mono tabular", fmtMmSs(ui.swElapsedMs / 1000));
        read.id = "swReadout";
        body.appendChild(read);
        const row = el("div", "btn-row");
        const startBtn = el("button", "btn btn-primary", ui.swRunning ? "Stop" : "Start");
        startBtn.type = "button";
        startBtn.style.flex = "1";
        startBtn.onclick = () => {
          if (ui.swRunning) {
            clearInterval(ui.swTimerId);
            ui.swRunning = false;
          } else {
            ui.swStartedAt = Date.now() - ui.swElapsedMs;
            ui.swRunning = true;
            ui.swTimerId = setInterval(() => {
              ui.swElapsedMs = Date.now() - ui.swStartedAt;
              const r = document.getElementById("swReadout");
              if (r) r.textContent = fmtMmSs(ui.swElapsedMs / 1000);
            }, 200);
          }
          openApp("clock");
        };
        const lapBtn = el("button", "btn btn-secondary", "Lap");
        lapBtn.type = "button";
        lapBtn.onclick = () => {
          ui.swLaps.unshift(fmtMmSs(ui.swElapsedMs / 1000));
          openApp("clock");
        };
        const resetBtn = el("button", "btn btn-secondary", "Reset");
        resetBtn.type = "button";
        resetBtn.onclick = () => {
          clearInterval(ui.swTimerId);
          ui.swRunning = false;
          ui.swElapsedMs = 0;
          ui.swLaps = [];
          openApp("clock");
        };
        row.append(startBtn, lapBtn, resetBtn);
        body.appendChild(row);
        if (ui.swLaps.length) {
          ui.swLaps.slice(0, 6).forEach((l, i) => {
            const lr = el("div", "row");
            lr.append(el("span", "muted-note", `Lap ${ui.swLaps.length - i}`), el("span", "mono tabular", l));
            card.appendChild(lr);
          });
          body.appendChild(card);
        }
      } else {
        const read = el("div", "big-readout mono tabular", fmtMmSs(ui.tmRemaining));
        read.id = "tmReadout";
        body.appendChild(read);
        const presets = el("div", "cmd-chips");
        [30, 60, 300, 600].forEach((sec) => {
          const b = el("button", "cmd-chip", sec < 60 ? `${sec}s` : `${sec / 60}m`);
          b.type = "button";
          b.onclick = () => {
            clearInterval(ui.tmTimerId);
            ui.tmRunning = false;
            ui.tmSecs = sec;
            ui.tmRemaining = sec;
            openApp("clock");
          };
          presets.appendChild(b);
        });
        body.appendChild(presets);
        const row = el("div", "btn-row");
        const toggle = el("button", "btn btn-primary", ui.tmRunning ? "Pause" : "Start");
        toggle.type = "button";
        toggle.style.flex = "1";
        toggle.onclick = () => {
          if (ui.tmRunning) {
            clearInterval(ui.tmTimerId);
            ui.tmRunning = false;
          } else {
            ui.tmRunning = true;
            ui.tmTimerId = setInterval(() => {
              if (ui.tmRemaining > 0) {
                ui.tmRemaining -= 1;
                const r = document.getElementById("tmReadout");
                if (r) r.textContent = fmtMmSs(ui.tmRemaining);
              } else {
                clearInterval(ui.tmTimerId);
                ui.tmRunning = false;
              }
            }, 1000);
          }
          openApp("clock");
        };
        const reset = el("button", "btn btn-secondary", "Reset");
        reset.type = "button";
        reset.onclick = () => {
          clearInterval(ui.tmTimerId);
          ui.tmRunning = false;
          ui.tmRemaining = ui.tmSecs;
          openApp("clock");
        };
        row.append(toggle, reset);
        body.appendChild(row);
      }
      return true;
    }

    // 9. CALCULATOR
    if (appId === "calculator") {
      titleEl.textContent = "Calculator";
      metaEl.textContent = "Offline";
      const screen = el("div", "calc-screen");
      screen.append(
        el("div", "calc-hist mono", ui.calcHistory || ""),
        el("div", "calc-val mono tabular", ui.calcExpr)
      );
      body.appendChild(screen);

      const grid = el("div", "calc-grid");
      [
        "C", "(", ")", "÷",
        "7", "8", "9", "×",
        "4", "5", "6", "-",
        "1", "2", "3", "+",
        "0", ".", "⌫", "=",
      ].forEach((k) => {
        const btn = el("button", `calc-key${["÷", "×", "-", "+", "="].includes(k) ? " op" : ""}${k === "=" ? " eq" : ""}`, k);
        btn.type = "button";
        btn.onclick = () => {
          if (k === "C") {
            ui.calcExpr = "0";
            ui.calcHistory = "";
          } else if (k === "⌫") {
            ui.calcExpr = ui.calcExpr.length > 1 ? ui.calcExpr.slice(0, -1) : "0";
          } else if (k === "=") {
            ui.calcHistory = ui.calcExpr;
            ui.calcExpr = evalCalc(ui.calcExpr);
          } else {
            ui.calcExpr = ui.calcExpr === "0" && !isNaN(Number(k)) ? k : ui.calcExpr + k;
          }
          openApp("calculator");
        };
        grid.appendChild(btn);
      });
      body.appendChild(grid);
      return true;
    }

    // 10. MAPS
    if (appId === "maps") {
      titleEl.textContent = "Maps";
      metaEl.textContent = osState.sensors.location ? "GPS Ready" : "Offline Pins";
      body.appendChild(
        renderVectorMap(phone.mapBookmarks, ui.selectedPinId, (id) => {
          ui.selectedPinId = id;
          openApp("maps");
        })
      );

      const sel = phone.mapBookmarks.find((b) => b.id === ui.selectedPinId) || phone.mapBookmarks[0];
      if (sel) body.appendChild(el("div", "kv-line", `Selected: ${sel.name} · ${sel.coords}`));

      const add = el("div", "composer-row");
      const nameIn = el("input", "text-input");
      nameIn.placeholder = "Save offline pin...";
      const saveBtn = el("button", "btn btn-primary btn-compact", "Pin");
      saveBtn.type = "button";
      saveBtn.onclick = async () => {
        if (!nameIn.value.trim()) return;
        applyState(
          await apiRequest("/api/phone/map/bookmark", {
            method: "POST",
            body: JSON.stringify({ name: nameIn.value }),
          })
        );
        openApp("maps");
      };
      add.append(nameIn, saveBtn);
      body.appendChild(add);

      const card = el("div", "section-block");
      phone.mapBookmarks.forEach((b) => {
        const row = el("div", "row");
        const info = el("div", "row-label");
        info.append(el("span", "", b.name), el("small", "mono", b.coords));
        const pick = el("button", `toggle-btn${b.id === ui.selectedPinId ? " safe" : ""}`, b.id === ui.selectedPinId ? "Active" : "View");
        pick.type = "button";
        pick.onclick = () => {
          ui.selectedPinId = b.id;
          openApp("maps");
        };
        row.append(info, pick);
        card.appendChild(row);
      });
      body.appendChild(card);
      return true;
    }

    // 11. WEATHER
    if (appId === "weather") {
      titleEl.textContent = "Weather";
      metaEl.textContent = "No GPS";
      const w = phone.weather;
      const sel = el("select");
      phone.weatherCities.forEach((c) => {
        const opt = el("option", "", c.city);
        opt.value = c.id;
        if (c.city === w.city) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.onchange = async () => {
        applyState(
          await apiRequest("/api/phone/weather/city", {
            method: "POST",
            body: JSON.stringify({ cityId: sel.value }),
          })
        );
        openApp("weather");
      };
      body.appendChild(sel);

      const hero = el("div", "weather-hero");
      hero.append(
        el("div", "weather-temp tabular", `${w.tempC}°C`),
        el("div", "section-title", w.condition),
        el("p", "muted-note", `H ${w.highC}° · L ${w.lowC}° · Humidity ${w.humidity}% · Wind ${w.windKmh} km/h`)
      );
      body.appendChild(hero);

      const hourly = el("div", "hourly-strip");
      w.hourly.forEach((temp, idx) => {
        const cell = el("div", "hourly-cell");
        cell.append(el("small", "", `+${idx * 2}h`), el("strong", "mono tabular", `${temp}°`));
        hourly.appendChild(cell);
      });
      body.appendChild(hourly);
      return true;
    }

    // 12. MUSIC
    if (appId === "music") {
      titleEl.textContent = "Music";
      metaEl.textContent = "Offline Audio";
      const track = TRACKS[ui.musicTrackIdx];
      const card = el("div", "music-card");
      card.append(
        el("div", "section-title", track.title),
        el("p", "muted-note", `${track.artist} · Synthesized on-device`)
      );
      const trackBar = el("div", "progress-track");
      const fill = el("div", "progress-fill");
      fill.id = "musicProgressFill";
      fill.style.width = `${(ui.musicProgress / track.duration) * 100}%`;
      trackBar.appendChild(fill);
      card.appendChild(trackBar);
      const pt = el("div", "muted-note mono tabular", `${fmtMmSs(ui.musicProgress)} / ${fmtMmSs(track.duration)}`);
      pt.id = "musicProgressTime";
      card.appendChild(pt);

      const ctrls = el("div", "btn-row");
      ctrls.style.marginTop = "12px";
      const prev = el("button", "btn btn-secondary", "Prev");
      prev.type = "button";
      prev.onclick = () => {
        window.controlCallidusMedia("prev");
        openApp("music");
      };
      const play = el("button", "btn btn-primary", ui.musicPlaying ? "Pause" : "Play");
      play.type = "button";
      play.style.flex = "1";
      play.onclick = () => {
        window.controlCallidusMedia("toggle");
        openApp("music");
      };
      const next = el("button", "btn btn-secondary", "Next");
      next.type = "button";
      next.onclick = () => {
        window.controlCallidusMedia("next");
        openApp("music");
      };
      ctrls.append(prev, play, next);
      card.appendChild(ctrls);

      const volRow = el("div", "slider-row");
      volRow.style.marginTop = "12px";
      volRow.appendChild(el("small", "", "Volume"));
      const slider = el("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.value = String(Math.round(ui.musicVolume * 100));
      slider.oninput = () => {
        ui.musicVolume = Number(slider.value) / 100;
        if (ui.audioNodes) ui.audioNodes.master.gain.value = ui.musicVolume * 0.12;
      };
      volRow.appendChild(slider);
      card.appendChild(volRow);
      body.appendChild(card);
      return true;
    }

    // 13. FILES
    if (appId === "files") {
      titleEl.textContent = "Files";
      metaEl.textContent = "Scoped";

      if (ui.activeFileId) {
        const f = phone.files.find((x) => x.id === ui.activeFileId);
        if (f) {
          const back = el("button", "deny-link", "← Files");
          back.type = "button";
          back.style.color = "var(--text-secondary)";
          back.style.alignSelf = "flex-start";
          back.onclick = () => {
            ui.activeFileId = null;
            openApp("files");
          };
          body.append(
            back,
            el("div", "section-title", f.name),
            el("p", "muted-note", `${f.folder} · ${f.size}${f.readOnly ? " · Read-Only" : ""}`),
            el("div", "diff-box", f.content)
          );
          if (!f.readOnly) {
            const del = el("button", "btn btn-danger btn-compact", "Shred File");
            del.type = "button";
            del.onclick = async () => {
              applyState(await apiRequest(`/api/phone/file/${f.id}`, { method: "DELETE" }));
              ui.activeFileId = null;
              openApp("files");
            };
            body.appendChild(del);
          }
          return true;
        }
      }

      const topRow = el("div", "btn-row");
      const newBtn = el("button", "btn btn-secondary btn-compact", ui.addingFile ? "Close" : "New File");
      newBtn.type = "button";
      newBtn.onclick = () => {
        ui.addingFile = !ui.addingFile;
        openApp("files");
      };
      const apkBtn = el("button", "btn btn-primary btn-compact", "Sideload APK");
      apkBtn.type = "button";
      apkBtn.onclick = () => {
        ui.playTab = "apk";
        openApp("playstore");
      };
      topRow.append(newBtn, apkBtn);
      body.appendChild(topRow);

      if (ui.addingFile) {
        const form = el("div", "section-block");
        const fn = el("input", "text-input");
        fn.placeholder = "notes.txt";
        const fc = el("textarea");
        fc.rows = 4;
        fc.style.marginTop = "8px";
        fc.placeholder = "File contents (stored in RAM)...";
        const save = el("button", "btn btn-primary btn-compact btn-block", "Save to RAM");
        save.type = "button";
        save.style.marginTop = "8px";
        save.onclick = async () => {
          if (!fn.value.trim()) return;
          applyState(
            await apiRequest("/api/phone/file", {
              method: "POST",
              body: JSON.stringify({ name: fn.value, content: fc.value }),
            })
          );
          ui.addingFile = false;
          openApp("files");
        };
        form.append(fn, fc, save);
        body.appendChild(form);
      }

      phone.files.forEach((f) => {
        const card = el("button", "list-card");
        card.type = "button";
        card.append(el("strong", "", f.name), el("span", "muted-note", `${f.folder} · ${f.size}`));
        card.onclick = () => {
          ui.activeFileId = f.id;
          openApp("files");
        };
        body.appendChild(card);
      });
      return true;
    }

    // 14. VOICE RECORDER
    if (appId === "voice") {
      titleEl.textContent = "Voice";
      metaEl.textContent = osState.sensors.mic ? "Ready" : "Mic Blocked";
      if (!osState.sensors.mic) {
        body.appendChild(renderHardwareGate("Voice Recorder", "Microphone", ctx));
        return true;
      }
      const timer = el("div", "big-readout mono tabular", fmtMmSs(ui.voiceSecs));
      timer.id = "voiceTimer";
      body.appendChild(timer);

      const recBtn = el("button", `btn ${ui.voiceRecording ? "btn-danger" : "btn-primary"} btn-block`, ui.voiceRecording ? "Stop & Encrypt Memo" : "Start Recording");
      recBtn.type = "button";
      recBtn.onclick = async () => {
        if (ui.voiceRecording) {
          clearInterval(ui.voiceTimerId);
          const dur = fmtMmSs(Math.max(1, ui.voiceSecs));
          ui.voiceRecording = false;
          ui.voiceSecs = 0;
          applyState(
            await apiRequest("/api/phone/recording", {
              method: "POST",
              body: JSON.stringify({ title: `Field memo ${phone.recordings.length + 1}`, duration: dur }),
            })
          );
          openApp("voice");
        } else {
          ui.voiceRecording = true;
          ui.voiceSecs = 0;
          ui.voiceTimerId = setInterval(() => {
            ui.voiceSecs += 1;
            const t = document.getElementById("voiceTimer");
            if (t) t.textContent = fmtMmSs(ui.voiceSecs);
          }, 1000);
          openApp("voice");
        }
      };
      body.appendChild(recBtn);

      const card = el("div", "section-block");
      phone.recordings.forEach((r) => {
        const row = el("div", "row");
        const info = el("div", "row-label");
        info.append(el("span", "", r.title), el("small", "", `${r.created} · E2EE`));
        row.append(info, el("span", "mono tabular", r.duration));
        card.appendChild(row);
      });
      body.appendChild(card);
      return true;
    }

    // 15. TASKS
    if (appId === "tasks") {
      titleEl.textContent = "Tasks";
      metaEl.textContent = "Local";
      const add = el("div", "composer-row");
      const inp = el("input", "text-input");
      inp.placeholder = "Add task or reminder...";
      const btn = el("button", "btn btn-primary btn-compact", "Add");
      btn.type = "button";
      btn.onclick = async () => {
        if (!inp.value.trim()) return;
        applyState(
          await apiRequest("/api/phone/task", {
            method: "POST",
            body: JSON.stringify({ title: inp.value }),
          })
        );
        openApp("tasks");
      };
      add.append(inp, btn);
      body.appendChild(add);

      const card = el("div", "section-block");
      phone.tasks.forEach((t) => {
        const row = el("div", "row");
        const tog = el("button", `task-label${t.done ? " done" : ""}`, `${t.done ? "✓ " : "○ "}${t.title}`);
        tog.type = "button";
        tog.onclick = async () => {
          applyState(await apiRequest(`/api/phone/task/${t.id}/toggle`, { method: "POST" }));
          openApp("tasks");
        };
        const del = el("button", "deny-link", "Del");
        del.type = "button";
        del.onclick = async () => {
          applyState(await apiRequest(`/api/phone/task/${t.id}`, { method: "DELETE" }));
          openApp("tasks");
        };
        row.append(tog, del);
        card.appendChild(row);
      });
      body.appendChild(card);
      return true;
    }

    // 16. FOSS APP STORE (with shortcut to Play Store & APK Sideloader)
    if (appId === "store") {
      titleEl.textContent = "App Store";
      metaEl.textContent = "Verified FOSS";
      const promo = el("div", "section-block");
      promo.append(
        el("div", "section-title", "Need Android Play Store apps or .apk files?"),
        el("p", "muted-note", "Launch the unprivileged Sandboxed Play Store or sideload local APKs with automatic tracker stripping.")
      );
      const goPlay = el("button", "btn btn-primary btn-compact btn-block", "Open Play Store & APK Sideloader");
      goPlay.type = "button";
      goPlay.style.marginTop = "10px";
      goPlay.onclick = () => {
        ui.playTab = "catalog";
        openApp("playstore");
      };
      promo.appendChild(goPlay);
      body.appendChild(promo);

      const card = el("div", "section-block");
      card.appendChild(el("div", "section-title", "Tracker-Free FOSS Catalog"));
      phone.store.forEach((item) => {
        const row = el("div", "row");
        const info = el("div", "row-label");
        info.append(
          el("span", "", item.name),
          el("small", "", `${item.category} · ${item.size} · ${item.summary}`)
        );
        const btn = el("button", `toggle-btn${item.installed ? "" : " safe"}`, item.installed ? "Remove" : "Install");
        btn.type = "button";
        btn.onclick = async () => {
          applyState(await apiRequest(`/api/phone/store/${item.id}/toggle`, { method: "POST" }));
          openApp("store");
        };
        row.append(info, btn);
        card.appendChild(row);
      });
      body.appendChild(card);
      return true;
    }

    return false;
  }

  window.renderEverydayApp = renderEverydayApp;
})();
