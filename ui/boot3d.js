import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const BOOT_DURATION_MS = 4300;
const BOOT_STAGES = [
  { at: 0.0, text: "Stage 1/4 · BootROM SHA-256 Verified" },
  { at: 0.28, text: "Stage 2/4 · Anti-Rollback Slot B (v4)" },
  { at: 0.56, text: "Stage 3/4 · MTE Memory & Sandbox Init" },
  { at: 0.82, text: "Stage 4/4 · Amnesic RAM & Mixnet Ready" },
];

// Reusable math objects (zero per-frame GC allocation)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareGl() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createShieldShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 1.32 * scale);
  s.bezierCurveTo(0.45 * scale, 1.24 * scale, 0.92 * scale, 1.04 * scale, 1.08 * scale, 0.92 * scale);
  s.bezierCurveTo(1.12 * scale, 0.12 * scale, 0.82 * scale, -0.78 * scale, 0, -1.36 * scale);
  s.bezierCurveTo(-0.82 * scale, -0.78 * scale, -1.12 * scale, 0.12 * scale, -1.08 * scale, 0.92 * scale);
  s.bezierCurveTo(-0.92 * scale, 1.04 * scale, -0.45 * scale, 1.24 * scale, 0, 1.32 * scale);
  return s;
}

function createMonogramCShape() {
  const outerR = 0.56;
  const innerR = 0.36;
  const startAngle = 0.55;
  const endAngle = Math.PI * 2 - 0.55;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startAngle, endAngle, false);
  shape.lineTo(Math.cos(endAngle) * innerR, Math.sin(endAngle) * innerR);
  shape.absarc(0, 0, innerR, endAngle, startAngle, true);
  shape.closePath();
  return shape;
}

function createHexCoreShape(radius = 0.24) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

let activeController = null;

export function playCallidusBoot3D({ onDone } = {}) {
  const overlay = document.getElementById("bootOverlay");
  const mount = document.getElementById("bootCanvasMount");
  const wordmark = document.getElementById("bootWordmark");
  const subtitle = document.getElementById("bootSubtitle");
  const progressFill = document.getElementById("bootProgressFill");
  const stageLine = document.getElementById("bootStageLine");
  const skipBtn = document.getElementById("bootSkipBtn");

  if (!overlay || !mount) {
    if (typeof onDone === "function") onDone();
    return;
  }

  // Stop any previous running boot instance cleanly
  if (activeController) {
    activeController.dispose(false);
    activeController = null;
  }

  overlay.classList.remove("hidden", "fade-out");
  wordmark.classList.remove("visible");
  subtitle.classList.remove("visible");
  progressFill.style.width = "0%";
  stageLine.textContent = BOOT_STAGES[0].text;
  mount.innerHTML = "";

  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const durationMs = prefersReduced ? 1100 : BOOT_DURATION_MS;

  let finished = false;
  let frameId = 0;
  let finishTimer = 0;
  let renderer = null;
  let scene = null;
  let camera = null;
  let pmrem = null;
  let envRT = null;

  const disposables = [];
  const track = (item) => {
    disposables.push(item);
    return item;
  };

  const cleanupResources = () => {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    clearTimeout(finishTimer);
    if (pmrem) pmrem.dispose();
    if (envRT) envRT.dispose();
    for (const d of disposables) {
      if (d && typeof d.dispose === "function") d.dispose();
    }
    if (renderer) {
      renderer.dispose();
      renderer.domElement?.remove();
      renderer = null;
    }
  };

  const complete = (triggerCallback = true) => {
    if (finished) return;
    finished = true;
    overlay.classList.add("fade-out");
    finishTimer = window.setTimeout(() => {
      cleanupResources();
      overlay.classList.add("hidden");
      overlay.classList.remove("fade-out");
      if (activeController?.complete === complete) activeController = null;
      if (triggerCallback && typeof onDone === "function") onDone();
    }, 340);
  };

  const disposeNow = (runCb = false) => {
    finished = true;
    cleanupResources();
    overlay.classList.add("hidden");
    overlay.classList.remove("fade-out");
    if (runCb && typeof onDone === "function") onDone();
  };

  skipBtn.onclick = () => complete(true);
  overlay.onclick = (e) => {
    if (e.target === overlay || e.target === mount || e.target.tagName === "CANVAS") {
      complete(true);
    }
  };

  activeController = { complete, dispose: disposeNow };

  // Build WebGL 3D Scene
  let isSoftwareGl = false;
  try {
    isSoftwareGl = detectSoftwareGl();
    const width = Math.max(300, overlay.clientWidth || 382);
    const height = Math.max(520, overlay.clientHeight || 794);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050811);
    scene.fog = new THREE.FogExp2(0x050811, 0.085);

    camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 0.18, 7.6);

    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.shadowMap.enabled = false;
    mount.appendChild(renderer.domElement);

    // Mandatory studio reflection map for metallic titanium & sapphire core
    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
    pmrem = null;

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x8ec5ff, 0x0b1628, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf8fbff, 2.4);
    keyLight.position.set(3.8, 4.4, 5.2);
    scene.add(keyLight);

    const rimBlue = new THREE.DirectionalLight(0x3b82ff, 2.2);
    rimBlue.position.set(-4.2, 2.0, -2.8);
    scene.add(rimBlue);

    const rimEmerald = new THREE.PointLight(0x34d399, 10, 12, 1.8);
    rimEmerald.position.set(1.6, -1.8, 2.8);
    scene.add(rimEmerald);

    const sweepLight = new THREE.PointLight(0x93c5fd, 8, 10, 2);
    sweepLight.position.set(-3.2, 0.5, 3.2);
    scene.add(sweepLight);

    // Hero Callidus Emblem Group (Composite multi-part PBR model)
    const emblem = new THREE.Group();
    emblem.position.set(0, 0.52, 0);
    scene.add(emblem);

    // 1. Outer Machined Titanium Shield Hull
    const outerGeo = track(
      new THREE.ExtrudeGeometry(createShieldShape(1.0), {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 4,
        curveSegments: 24,
      })
    );
    outerGeo.center();
    const titaniumMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1b2436,
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.8,
        clearcoatRoughness: 0.16,
      })
    );
    const outerShield = new THREE.Mesh(outerGeo, titaniumMat);
    emblem.add(outerShield);

    // 2. Sculpted Chrome Rim Frame
    const rimGeo = track(
      new THREE.ExtrudeGeometry(
        (() => {
          const s = createShieldShape(0.86);
          const hole = new THREE.Path();
          hole.moveTo(0, 1.08);
          hole.bezierCurveTo(0.36, 1.0, 0.72, 0.84, 0.84, 0.74);
          hole.bezierCurveTo(0.86, 0.08, 0.62, -0.62, 0, -1.06);
          hole.bezierCurveTo(-0.62, -0.62, -0.86, 0.08, -0.84, 0.74);
          hole.bezierCurveTo(-0.72, 0.84, -0.36, 1.0, 0, 1.08);
          s.holes.push(hole);
          return s;
        })(),
        {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.02,
          bevelSegments: 3,
          curveSegments: 24,
        }
      )
    );
    rimGeo.center();
    const chromeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        metalness: 0.98,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const shieldRim = new THREE.Mesh(rimGeo, chromeMat);
    shieldRim.position.z = 0.14;
    emblem.add(shieldRim);

    // 3. Inner Deep Sapphire-Emerald Core Plate
    const corePlateGeo = track(
      new THREE.ExtrudeGeometry(createShieldShape(0.75), {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 3,
        curveSegments: 20,
      })
    );
    corePlateGeo.center();
    const coreGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b3a4a,
        emissive: 0x0a6c5a,
        emissiveIntensity: 0.45,
        metalness: 0.25,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        iridescence: 0.9,
        iridescenceIOR: 1.35,
      })
    );
    const corePlate = new THREE.Mesh(corePlateGeo, coreGlassMat);
    corePlate.position.z = 0.17;
    emblem.add(corePlate);

    // 4. Sculpted Platinum "C" Monogram Crest
    const monoGeo = track(
      new THREE.ExtrudeGeometry(createMonogramCShape(), {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.025,
        bevelSegments: 3,
        curveSegments: 28,
      })
    );
    monoGeo.center();
    const platinumMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        emissive: 0x3b82ff,
        emissiveIntensity: 0.18,
        metalness: 0.95,
        roughness: 0.14,
        clearcoat: 1.0,
      })
    );
    const monogram = new THREE.Mesh(monoGeo, platinumMat);
    monogram.position.set(-0.04, 0.02, 0.3);
    emblem.add(monogram);

    // 5. Center Emerald Faceted Hex Key-Core (symbolizes Hardware Enclave)
    const hexGeo = track(
      new THREE.ExtrudeGeometry(createHexCoreShape(0.18), {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2,
      })
    );
    hexGeo.center();
    const emeraldCoreMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.15,
        metalness: 0.3,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    const hexCore = new THREE.Mesh(hexGeo, emeraldCoreMat);
    hexCore.position.set(0.06, 0.02, 0.34);
    emblem.add(hexCore);

    // 6. Three Counter-Rotating Orbital Gyro Rings (Verified Boot / Amnesic RAM / Mixnet)
    const ringGroup = new THREE.Group();
    emblem.add(ringGroup);

    const ringGeoA = track(new THREE.TorusGeometry(1.76, 0.024, 16, 84));
    const ringMatA = track(
      new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x2563eb,
        emissiveIntensity: 0.7,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.set(Math.PI * 0.36, Math.PI * 0.12, 0);
    ringGroup.add(ringA);

    const ringGeoB = track(new THREE.TorusGeometry(2.04, 0.018, 16, 92));
    const ringMatB = track(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.65,
        metalness: 0.82,
        roughness: 0.24,
      })
    );
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.set(-Math.PI * 0.34, Math.PI * 0.22, Math.PI * 0.15);
    ringGroup.add(ringB);

    const ringGeoC = track(new THREE.TorusGeometry(2.3, 0.012, 12, 96));
    const ringMatC = track(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.94,
        roughness: 0.2,
      })
    );
    const ringC = new THREE.Mesh(ringGeoC, ringMatC);
    ringC.rotation.set(Math.PI * 0.48, -Math.PI * 0.1, 0);
    ringGroup.add(ringC);

    // 7. Instanced Mixnet Relay Nodes Orbiting the Emblem
    const nodeCount = 18;
    const nodeGeo = track(new THREE.OctahedronGeometry(0.055, 0));
    const nodeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    const nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    nodesMesh.frustumCulled = false;
    const nodeSeeds = [];
    for (let i = 0; i < nodeCount; i++) {
      nodeSeeds.push({
        angle: (i / nodeCount) * Math.PI * 2,
        radius: 1.72 + (i % 3) * 0.28,
        tilt: ((i % 3) - 1) * 0.58,
        speed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.12),
        scale: 0.85 + (i % 3) * 0.2,
      });
      _color.setHex(i % 2 === 0 ? 0x34d399 : 0x60a5fa);
      nodesMesh.setColorAt(i, _color);
    }
    if (nodesMesh.instanceColor) nodesMesh.instanceColor.needsUpdate = true;
    emblem.add(nodesMesh);

    // 8. Atmospheric Entropy Dust Field
    const dustCount = 180;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 1.6 + Math.random() * 5.2;
      const theta = Math.random() * Math.PI * 2;
      dustPositions[i * 3] = Math.cos(theta) * r;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
      dustPositions[i * 3 + 2] = -0.8 - Math.random() * 6.5;
    }
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.04,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (gl && typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (finished) {
            gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 65);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const startTime = performance.now();

    function renderFrame() {
      if (finished || !renderer) return;
      const elapsedMs = performance.now() - startTime;
      const t = Math.min(1, elapsedMs / durationMs);
      const sec = elapsedMs * 0.001;

      // Choreographed 3D assembly
      const introEase = easeOutCubic(Math.min(1, t / 0.45));
      const assembleEase = easeInOutQuart(Math.min(1, Math.max(0, (t - 0.12) / 0.42)));
      const settleEase = easeOutCubic(Math.min(1, Math.max(0, (t - 0.4) / 0.45)));

      // Camera glides subtly forward from wide drama to hero framing
      camera.position.z = THREE.MathUtils.lerp(11.4, 7.2, introEase);
      camera.position.y = THREE.MathUtils.lerp(0.65, 0.08, introEase) + Math.sin(sec * 1.1) * 0.06;
      camera.lookAt(0, 0.42, 0);

      // Emblem spins into crisp front view then performs regal hover-tilt
      const yawSpin = (1 - assembleEase) * Math.PI * 1.35 + Math.sin(sec * 0.9) * 0.16 * settleEase;
      const pitchTilt = (1 - introEase) * -0.42 + Math.cos(sec * 0.7) * 0.07 * settleEase;
      emblem.rotation.set(pitchTilt, yawSpin, Math.sin(sec * 0.5) * 0.03 * settleEase);

      const scaleVal = THREE.MathUtils.lerp(0.45, 1.0, introEase);
      emblem.scale.setScalar(scaleVal);

      // Layered Z-assembly pop (exploded -> locked tight!)
      outerShield.position.z = THREE.MathUtils.lerp(-1.6, 0, assembleEase);
      shieldRim.position.z = THREE.MathUtils.lerp(1.4, 0.14, assembleEase);
      corePlate.position.z = THREE.MathUtils.lerp(-0.9, 0.17, assembleEase);
      monogram.position.z = THREE.MathUtils.lerp(2.2, 0.3, assembleEase);
      hexCore.position.z = THREE.MathUtils.lerp(3.0, 0.34, assembleEase);
      hexCore.rotation.z = sec * 0.8 + (1 - assembleEase) * Math.PI;

      // Specular sweep light moves left -> right across beveled titanium
      sweepLight.position.x = THREE.MathUtils.lerp(-4.5, 4.5, Math.min(1, Math.max(0, (t - 0.18) / 0.5)));
      sweepLight.intensity = 6 + Math.sin(Math.min(1, Math.max(0, (t - 0.18) / 0.5)) * Math.PI) * 14;
      emeraldCoreMat.emissiveIntensity = 0.85 + Math.sin(sec * 3.2) * 0.35;

      // Rings expand from core then settle counter-rotating
      const ringScale = THREE.MathUtils.lerp(0.25, 1.0, introEase);
      ringGroup.scale.setScalar(ringScale);
      ringA.rotation.z = sec * 0.55;
      ringB.rotation.x = -Math.PI * 0.34 + sec * 0.38;
      ringB.rotation.y = Math.PI * 0.22 + sec * 0.25;
      ringC.rotation.z = -sec * 0.22;

      // Orbiting mixnet relay nodes
      for (let i = 0; i < nodeCount; i++) {
        const s = nodeSeeds[i];
        const a = s.angle + sec * s.speed;
        const r = s.radius * THREE.MathUtils.lerp(0.4, 1.0, introEase);
        _dummy.position.set(
          Math.cos(a) * r,
          Math.sin(a) * r * Math.sin(s.tilt),
          Math.sin(a) * r * Math.cos(s.tilt)
        );
        _dummy.rotation.set(sec * 1.4 + i, sec * 1.1, 0);
        _dummy.scale.setScalar(s.scale * Math.min(1, t * 2.4));
        _dummy.updateMatrix();
        nodesMesh.setMatrixAt(i, _dummy.matrix);
      }
      nodesMesh.instanceMatrix.needsUpdate = true;

      dustPoints.rotation.y = sec * 0.04;

      // Sync HUD wordmark & real boot stages
      if (t >= 0.34) wordmark.classList.add("visible");
      if (t >= 0.5) subtitle.classList.add("visible");
      progressFill.style.width = `${Math.round(t * 100)}%`;

      let activeStage = BOOT_STAGES[0].text;
      for (const st of BOOT_STAGES) {
        if (t >= st.at) activeStage = st.text;
      }
      stageLine.textContent = activeStage;

      renderer.render(scene, camera);

      if (t >= 1) {
        complete(true);
        return;
      }
      if (isSoftwareGl) afterDraw(renderFrame);
      else frameId = requestAnimationFrame(renderFrame);
    }

    renderFrame();
  } catch {
    // Graceful non-WebGL fallback (still shows clean animated wordmark & progress)
    mount.innerHTML = '<div class="boot-fallback-crest" aria-hidden="true"><div class="boot-fallback-ring"></div><div class="boot-fallback-shield">C</div></div>';
    wordmark.classList.add("visible");
    subtitle.classList.add("visible");
    const start = performance.now();
    const tick = () => {
      if (finished) return;
      const t = Math.min(1, (performance.now() - start) / Math.min(durationMs, 2200));
      progressFill.style.width = `${Math.round(t * 100)}%`;
      for (const st of BOOT_STAGES) {
        if (t >= st.at) stageLine.textContent = st.text;
      }
      if (t >= 1) complete(true);
      else frameId = requestAnimationFrame(tick);
    };
    tick();
  }
}

window.playCallidusBoot3D = playCallidusBoot3D;
