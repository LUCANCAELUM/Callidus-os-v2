/* Callidus OS — Unified 60fps Pointer-Driven Gesture & Morph Controller */
(function () {
  const SPRING_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  const EDGE_ZONE_PX = 20;
  const BACK_COMMIT_PX = 86;
  const BACK_COMMIT_VEL = 0.52;

  function rubber(delta, max = 140) {
    const sign = delta < 0 ? -1 : 1;
    const abs = Math.abs(delta);
    return sign * (abs * max) / (abs + max * 0.72);
  }

  function animateClear(el, ms = 240) {
    if (!el) return;
    el.style.transition = `transform ${ms}ms ${SPRING_EASE}, opacity ${ms}ms ease`;
    el.style.transform = "";
    el.style.opacity = "";
    setTimeout(() => {
      if (el) el.style.transition = "";
    }, ms + 20);
  }

  window.callidusHeroMorph = function (sourceEl, frameEl, colorHint) {
    const layer = document.getElementById("heroMorphLayer");
    if (!layer || !frameEl || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const fRect = frameEl.getBoundingClientRect();
    let sRect = null;
    if (sourceEl && typeof sourceEl.getBoundingClientRect === "function") {
      sRect = sourceEl.getBoundingClientRect();
    }
    if (!sRect || sRect.width < 8 || sRect.height < 8) return;

    const sx = sRect.left - fRect.left;
    const sy = sRect.top - fRect.top;
    const scaleX = Math.max(0.08, sRect.width / fRect.width);
    const scaleY = Math.max(0.08, sRect.height / fRect.height);

    layer.style.left = "0px";
    layer.style.top = "0px";
    layer.style.width = `${fRect.width}px`;
    layer.style.height = `${fRect.height}px`;
    layer.style.background = colorHint || "var(--surface-elevated)";
    layer.style.transition = "none";
    layer.style.opacity = "0.92";
    layer.style.clipPath = "inset(0% 0% 0% 0% round 22px)";
    layer.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${scaleX}, ${scaleY})`;
    layer.classList.remove("hidden");
    void layer.offsetWidth;

    requestAnimationFrame(() => {
      layer.style.transition = `transform 260ms ${SPRING_EASE}, opacity 240ms ease, clip-path 260ms ${SPRING_EASE}`;
      layer.style.transform = "translate3d(0px, 0px, 0) scale(1, 1)";
      layer.style.clipPath = "inset(0% 0% 0% 0% round 38px)";
      layer.style.opacity = "0";
      setTimeout(() => {
        layer.classList.add("hidden");
        layer.style.transition = "";
      }, 280);
    });
  };

  window.initCallidusGestures = function (hooks) {
    const frame = document.getElementById("phoneFrame");
    const puck = document.getElementById("edgeBackPuck");
    const homeBar = document.getElementById("homeBar");
    if (!frame) return;

    const edgePanel = document.getElementById("edgePanel");
    const edgeScrim = document.getElementById("edgeScrim");
    const edgeHandle = document.getElementById("edgeHandle");
    let state = null;
    let suppressHandleClick = false;

    const reducedMotion = () =>
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    // Damped spring-physics controller for Edge Panel + fluid blur scrim
    const edgeSpring = {
      p: 0, // 0 = closed, 1 = open (>1 = elastic overshoot)
      v: 0,
      target: 0,
      raf: 0,
      lastTs: 0,
      openFlag: false,
      dragging: false,
    };

    function applyEdgeVisual(p) {
      if (!edgePanel) return;
      const clamped = Math.max(0, Math.min(1, p));
      // Allow subtle elastic overshoot past 1.0 on open spring/rubber-band
      const over = p > 1 ? (p - 1) * 0.45 : 0;
      const tx = (1 - clamped) * 208 - over * 18;
      const scale = 0.91 + clamped * 0.09 + over * 0.025;
      const panelBlur = (clamped * 32).toFixed(1);
      const panelSat = Math.round(100 + clamped * 95);
      const scrimBlur = (clamped * 14).toFixed(1);
      const scrimSat = Math.round(100 + clamped * 35);
      const panelOpacity = Math.min(1, Math.pow(clamped, 0.72));

      edgePanel.style.setProperty("--edge-progress", clamped.toFixed(3));
      edgePanel.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0) scale(${scale.toFixed(4)})`;
      edgePanel.style.opacity = panelOpacity.toFixed(3);
      edgePanel.style.backdropFilter = `blur(${panelBlur}px) saturate(${panelSat}%)`;
      edgePanel.style.webkitBackdropFilter = `blur(${panelBlur}px) saturate(${panelSat}%)`;

      if (edgeScrim) {
        edgeScrim.style.opacity = clamped.toFixed(3);
        edgeScrim.style.backdropFilter = `blur(${scrimBlur}px) saturate(${scrimSat}%)`;
        edgeScrim.style.webkitBackdropFilter = `blur(${scrimBlur}px) saturate(${scrimSat}%)`;
      }
    }

    function stopEdgeRaf() {
      if (edgeSpring.raf) {
        cancelAnimationFrame(edgeSpring.raf);
        edgeSpring.raf = 0;
      }
    }

    function finalizeEdgeClosed() {
      if (!edgePanel) return;
      edgePanel.classList.add("hidden");
      edgePanel.classList.remove("open", "dragging");
      edgePanel.setAttribute("aria-hidden", "true");
      if (edgeScrim) {
        edgeScrim.classList.add("hidden");
        edgeScrim.classList.remove("open");
      }
      if (edgeHandle) {
        edgeHandle.classList.remove("retracted", "dragging");
        edgeHandle.setAttribute("aria-expanded", "false");
      }
    }

    function stepEdgeSpring(ts) {
      if (!edgeSpring.lastTs) edgeSpring.lastTs = ts;
      const dt = Math.min(0.032, Math.max(0.004, (ts - edgeSpring.lastTs) / 1000));
      edgeSpring.lastTs = ts;

      // Slightly underdamped on open for tactile settle; critically damped on close
      const stiffness = edgeSpring.target === 1 ? 340 : 420;
      const damping = edgeSpring.target === 1 ? 25 : 36;
      const disp = edgeSpring.p - edgeSpring.target;
      const accel = -stiffness * disp - damping * edgeSpring.v;
      edgeSpring.v += accel * dt;
      edgeSpring.p += edgeSpring.v * dt;

      if (edgeSpring.p < 0 && edgeSpring.target === 0) {
        edgeSpring.p = 0;
        edgeSpring.v = 0;
      }

      applyEdgeVisual(edgeSpring.p);

      const settled =
        Math.abs(edgeSpring.p - edgeSpring.target) < 0.003 &&
        Math.abs(edgeSpring.v) < 0.015;

      if (settled) {
        edgeSpring.p = edgeSpring.target;
        edgeSpring.v = 0;
        edgeSpring.raf = 0;
        edgeSpring.lastTs = 0;
        applyEdgeVisual(edgeSpring.target);
        if (edgeSpring.target === 0) finalizeEdgeClosed();
        return;
      }
      edgeSpring.raf = requestAnimationFrame(stepEdgeSpring);
    }

    function ensureEdgeMountedForOpen() {
      if (!edgePanel) return;
      if (!edgeSpring.openFlag) {
        hooks.onBeforeEdgeOpen?.();
      }
      edgePanel.classList.remove("hidden");
      edgePanel.setAttribute("aria-hidden", "false");
      if (edgeScrim) {
        edgeScrim.classList.remove("hidden");
      }
    }

    function springEdgeTo(target, initialVel = 0) {
      if (!edgePanel) return;
      stopEdgeRaf();
      edgeSpring.dragging = false;
      edgeSpring.target = target;
      edgeSpring.openFlag = target === 1;
      edgePanel.classList.remove("dragging");

      if (target === 1) {
        ensureEdgeMountedForOpen();
        void edgePanel.offsetWidth;
        edgePanel.classList.add("open");
        edgeScrim?.classList.add("open");
        if (edgeHandle) {
          edgeHandle.classList.add("retracted");
          edgeHandle.classList.remove("dragging");
          edgeHandle.setAttribute("aria-expanded", "true");
        }
      } else {
        edgePanel.classList.remove("open");
        edgeScrim?.classList.remove("open");
        if (edgeHandle) {
          edgeHandle.classList.remove("retracted", "dragging");
          edgeHandle.setAttribute("aria-expanded", "false");
        }
      }

      if (reducedMotion()) {
        edgeSpring.p = target;
        edgeSpring.v = 0;
        applyEdgeVisual(target);
        if (target === 0) finalizeEdgeClosed();
        return;
      }

      edgeSpring.v = initialVel;
      edgeSpring.lastTs = 0;
      edgeSpring.raf = requestAnimationFrame(stepEdgeSpring);
    }

    window.callidusEdgePanel = {
      open: (vel = 0) => springEdgeTo(1, vel),
      close: (vel = 0) => springEdgeTo(0, vel),
      toggle: () => springEdgeTo(edgeSpring.openFlag ? 0 : 1, 0),
      isOpen: () => edgeSpring.openFlag,
      consumeHandleClickSuppress: () => {
        if (!suppressHandleClick) return false;
        suppressHandleClick = false;
        return true;
      },
    };

    if (edgeScrim) {
      edgeScrim.addEventListener("click", () => {
        if (edgeSpring.openFlag) {
          hooks.haptic?.(6);
          springEdgeTo(0, -1.8);
        }
      });
    }

    function getTopDismissible() {
      for (const id of ["finderOverlay", "drawerOverlay", "recentsOverlay", "shadeOverlay"]) {
        const node = document.getElementById(id);
        if (node && !node.classList.contains("hidden")) return { kind: "overlay", id, node };
      }
      if (edgePanel && edgeSpring.openFlag) return { kind: "edge", id: "edgePanel", node: edgePanel };
      const expand = document.getElementById("nowBarExpandSheet");
      if (expand && !expand.classList.contains("hidden")) return { kind: "overlay", id: "nowBarExpandSheet", node: expand };
      const appScreen = document.getElementById("appScreen");
      if (appScreen && appScreen.classList.contains("active")) return { kind: "app", id: "appScreen", node: appScreen };
      return null;
    }

    function hidePuck() {
      if (!puck) return;
      puck.classList.add("hidden");
      puck.classList.remove("armed", "right");
      puck.style.transform = "";
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest("input, textarea, select, [data-no-gesture]")) return;
      const lockActive = document.getElementById("lockScreen")?.classList.contains("active");
      const rect = frame.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;

      // 0a. Edge Panel Handle Drag-to-Open (with spring & progressive blur)
      if (!lockActive && edgePanel && !edgeSpring.openFlag && edgeHandle && !edgeHandle.classList.contains("hidden")) {
        const onHandle = e.target === edgeHandle || e.target.closest("#edgeHandle");
        const hRect = edgeHandle.getBoundingClientRect();
        const inHandleBand = lx >= rect.width - 24 && e.clientY >= hRect.top - 16 && e.clientY <= hRect.bottom + 16;
        if (onHandle || inHandleBand) {
          stopEdgeRaf();
          state = {
            mode: "edge-open",
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastT: performance.now(),
            vx: 0,
            moved: false,
            panelW: Math.max(180, edgePanel.offsetWidth || 194),
          };
          return;
        }
      }

      // 0b. Edge Panel / Scrim Horizontal Drag-to-Close
      if (!lockActive && edgePanel && edgeSpring.openFlag && (edgePanel.contains(e.target) || e.target === edgeScrim)) {
        stopEdgeRaf();
        state = {
          mode: "edge-close",
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastT: performance.now(),
          vx: 0,
          moved: false,
          startP: edgeSpring.p,
          panelW: Math.max(180, edgePanel.offsetWidth || 194),
        };
        return;
      }

      // 1. Gesture Pill Drag (Home / Recents / Horizontal App Scrub)
      if (homeBar && e.target === homeBar && !frame.classList.contains("nav-3btn") && !lockActive) {
        state = {
          mode: "pill",
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          lastT: performance.now(),
          vx: 0,
          vy: 0,
          target: document.getElementById("appScreen"),
          moved: false,
        };
        homeBar.setPointerCapture?.(e.pointerId);
        return;
      }

      // 2. Predictive Edge-Back (left or right 20px edge)
      if (!lockActive && (lx <= EDGE_ZONE_PX || lx >= rect.width - EDGE_ZONE_PX)) {
        const top = getTopDismissible();
        if (top) {
          state = {
            mode: "edge-back",
            side: lx <= EDGE_ZONE_PX ? "left" : "right",
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastT: performance.now(),
            vx: 0,
            top,
            moved: false,
          };
          return;
        }
      }

      // 3. Split Top Status Pull-Down (Left = Notifications, Right = Quick Panel)
      if (!lockActive && ly <= 42 && document.getElementById("shadeOverlay")?.classList.contains("hidden")) {
        state = {
          mode: "pull-shade",
          tab: lx < rect.width * 0.5 ? "notifs" : "quick",
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastY: e.clientY,
          lastT: performance.now(),
          vy: 0,
          moved: false,
        };
        return;
      }

      // 4. Horizontal swipe inside Shade to switch Notifications <-> Quick Panel
      const shade = document.getElementById("shadeOverlay");
      if (shade && !shade.classList.contains("hidden") && shade.contains(e.target) && !e.target.closest('input[type="range"]')) {
        state = {
          mode: "shade-swipe",
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastT: performance.now(),
          vx: 0,
          shade,
          moved: false,
        };
      }
    }

    function onPointerMove(e) {
      if (!state || e.pointerId !== state.pointerId) return;
      const now = performance.now();
      const dt = Math.max(8, now - state.lastT);
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      state.vx = (e.clientX - (state.lastX ?? e.clientX)) / dt;
      state.vy = (e.clientY - (state.lastY ?? e.clientY)) / dt;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.lastT = now;

      if (state.mode === "edge-open") {
        const pull = state.startX - e.clientX;
        if (pull < 5 && !state.moved) return;
        if (Math.abs(dy) > Math.abs(pull) * 1.6 && !state.moved) {
          state = null;
          return;
        }
        if (!state.moved) {
          state.moved = true;
          edgeSpring.dragging = true;
          ensureEdgeMountedForOpen();
          edgePanel?.classList.add("dragging");
          edgeHandle?.classList.add("dragging");
        }
        const rawP = pull / state.panelW;
        const p = rawP <= 1 ? Math.max(0, rawP) : 1 + rubber(rawP - 1, 0.35);
        edgeSpring.p = p;
        applyEdgeVisual(p);
        return;
      }

      if (state.mode === "edge-close") {
        const push = e.clientX - state.startX;
        if (!state.moved) {
          if (Math.abs(push) < 10) return;
          if (Math.abs(dy) > Math.abs(push) * 1.15 || push < -14) {
            state = null;
            return;
          }
          state.moved = true;
          edgeSpring.dragging = true;
          edgePanel?.classList.add("dragging");
        }
        const rawP = state.startP - push / state.panelW;
        const p = rawP <= 1 ? Math.max(0, rawP) : 1 + rubber(rawP - 1, 0.25);
        edgeSpring.p = p;
        applyEdgeVisual(p);
        return;
      }

      if (state.mode === "edge-back") {
        const inward = state.side === "left" ? dx : -dx;
        if (inward < 6) return;
        if (Math.abs(dy) > inward * 1.45 && !state.moved) {
          state = null;
          hidePuck();
          return;
        }
        state.moved = true;
        const damped = Math.max(0, rubber(inward, 150));
        const progress = Math.min(1, inward / BACK_COMMIT_PX);
        const dir = state.side === "left" ? 1 : -1;
        state.top.node.style.transition = "none";
        state.top.node.style.transform = `translate3d(${dir * damped * 0.55}px, 0, 0) scale(${1 - progress * 0.055})`;
        if (puck) {
          puck.classList.remove("hidden");
          puck.classList.toggle("right", state.side === "right");
          puck.classList.toggle("armed", inward >= BACK_COMMIT_PX || Math.abs(state.vx) >= BACK_COMMIT_VEL);
          const tx = state.side === "left" ? Math.min(26, -34 + damped * 0.72) : Math.max(-26, 34 - damped * 0.72);
          puck.style.transform = `translate3d(${tx}px, 0, 0) scale(${0.75 + progress * 0.3})`;
        }
        return;
      }

      if (state.mode === "pill") {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && !state.moved) return;
        state.moved = true;
        const appActive = state.target && state.target.classList.contains("active");
        if (appActive && dy < 0) {
          const pull = Math.min(140, Math.abs(dy));
          const scale = Math.max(0.72, 1 - pull / 420);
          state.target.style.transition = "none";
          state.target.style.transform = `translate3d(${rubber(dx, 90) * 0.4}px, ${-pull * 0.48}px, 0) scale(${scale})`;
          state.target.style.borderRadius = `${Math.round(pull * 0.25)}px`;
        }
        return;
      }

      if (state.mode === "pull-shade" && dy > 22) {
        state.moved = true;
        hooks.openShade?.(state.tab);
        state = null;
        return;
      }

      if (state.mode === "shade-swipe") {
        if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          state.moved = true;
          state.shade.style.transition = "none";
          state.shade.style.transform = `translate3d(${rubber(dx, 90) * 0.35}px, 0, 0)`;
        }
      }
    }

    function onPointerUp(e) {
      if (!state || e.pointerId !== state.pointerId) return;
      const cur = state;
      state = null;
      const dx = e.clientX - cur.startX;
      const dy = e.clientY - cur.startY;

      if (cur.mode === "edge-open") {
        edgeHandle?.classList.remove("dragging");
        if (!cur.moved) return;
        suppressHandleClick = true;
        setTimeout(() => { suppressHandleClick = false; }, 120);
        const velP = -cur.vx * 1000 / cur.panelW; // positive = opening velocity (progress/sec)
        const shouldOpen = edgeSpring.p >= 0.34 || velP > 1.8;
        if (shouldOpen) hooks.haptic?.(10);
        springEdgeTo(shouldOpen ? 1 : 0, Math.max(-6, Math.min(8, velP)));
        return;
      }

      if (cur.mode === "edge-close") {
        if (!cur.moved) return;
        const velP = -cur.vx * 1000 / cur.panelW; // negative = closing velocity
        const shouldClose = edgeSpring.p <= 0.66 || velP < -1.8;
        if (shouldClose) hooks.haptic?.(7);
        springEdgeTo(shouldClose ? 0 : 1, Math.max(-8, Math.min(6, velP)));
        return;
      }

      if (cur.mode === "edge-back") {
        const inward = cur.side === "left" ? dx : -dx;
        const commit = cur.moved && (inward >= BACK_COMMIT_PX || (inward > 32 && Math.abs(cur.vx) >= BACK_COMMIT_VEL));
        hidePuck();
        if (commit) {
          if (cur.top.kind === "edge") {
            springEdgeTo(0, -3.2);
            hooks.haptic?.(8);
            return;
          }
          const dir = cur.side === "left" ? 1 : -1;
          cur.top.node.style.transition = `transform 180ms ${SPRING_EASE}, opacity 180ms ease`;
          cur.top.node.style.transform = `translate3d(${dir * 75}%, 0, 0) scale(0.92)`;
          cur.top.node.style.opacity = "0";
          setTimeout(() => {
            cur.top.node.style.transition = "";
            cur.top.node.style.transform = "";
            cur.top.node.style.opacity = "";
            if (cur.top.kind === "overlay") {
              cur.top.node.classList.add("hidden");
            } else {
              hooks.goHome?.();
            }
            hooks.haptic?.(8);
          }, 165);
        } else {
          animateClear(cur.top.node);
        }
        return;
      }

      if (cur.mode === "pill") {
        if (cur.target) {
          animateClear(cur.target);
          cur.target.style.borderRadius = "";
        }
        if (!cur.moved) return;
        if (dy <= -92) {
          hooks.openRecents?.();
          hooks.haptic?.(12);
        } else if (dy <= -38) {
          hooks.goHome?.();
          hooks.haptic?.(8);
        } else if (Math.abs(dx) >= 48) {
          hooks.scrubRecent?.(dx < 0 ? 1 : -1);
          hooks.haptic?.(8);
        }
        return;
      }

      if (cur.mode === "shade-swipe") {
        animateClear(cur.shade);
        if (cur.moved && Math.abs(dx) >= 56) {
          hooks.switchShadeTab?.(dx < 0 ? "quick" : "notifs");
          hooks.haptic?.(7);
        }
      }
    }

    function onPointerCancel() {
      if (!state) return;
      if (state.mode === "edge-open" && state.moved) {
        edgeHandle?.classList.remove("dragging");
        springEdgeTo(edgeSpring.p >= 0.5 ? 1 : 0, 0);
      } else if (state.mode === "edge-close" && state.moved) {
        springEdgeTo(edgeSpring.p <= 0.5 ? 0 : 1, 0);
      }
      if (state.top?.node) animateClear(state.top.node);
      if (state.target) {
        animateClear(state.target);
        state.target.style.borderRadius = "";
      }
      if (state.shade) animateClear(state.shade);
      hidePuck();
      state = null;
    }

    frame.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerCancel, { passive: true });
  };

  // Fluid 3D Glassmorphic Depth Tilting on Mouse / Device Gyroscope
  (function initCardTilt() {
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;

    function updateTilt() {
      const frame = document.getElementById("phoneFrame");
      if (!frame) return;
      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;
      frame.style.setProperty("--tilt-x", `${curX.toFixed(2)}deg`);
      frame.style.setProperty("--tilt-y", `${curY.toFixed(2)}deg`);
      if (Math.abs(targetX - curX) > 0.02 || Math.abs(targetY - curY) > 0.02) {
        rafId = requestAnimationFrame(updateTilt);
      } else {
        rafId = 0;
      }
    }

    function queueUpdate() {
      if (!rafId && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        rafId = requestAnimationFrame(updateTilt);
      }
    }

    window.addEventListener("pointermove", (e) => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const frame = document.getElementById("phoneFrame");
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / (window.innerWidth / 2);
      const dy = (e.clientY - cy) / (window.innerHeight / 2);
      targetY = Math.max(-7, Math.min(7, dx * 7.5));
      targetX = Math.max(-7, Math.min(7, -dy * 7.5));
      queueUpdate();
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
      targetX = 0;
      targetY = 0;
      queueUpdate();
    });

    if (window.DeviceOrientationEvent) {
      window.addEventListener("deviceorientation", (e) => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        if (e.gamma !== null && e.beta !== null) {
          targetY = Math.max(-9, Math.min(9, (e.gamma / 45) * 7.5));
          targetX = Math.max(-9, Math.min(9, ((e.beta - 45) / 45) * -7.5));
          queueUpdate();
        }
      }, { passive: true });
    }
  })();
})();
