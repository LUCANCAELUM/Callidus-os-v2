import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { after, before, describe, it } from "node:test";

const TEST_PORT = 3297;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
let serverProc;

async function waitForServer(timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/status`);
      if (res.ok) return;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("Test server did not start within timeout");
}

async function reqJson(pathname, options = {}) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

before(async () => {
  serverProc = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: String(TEST_PORT), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await waitForServer();
});

after(() => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill("SIGTERM");
  }
});

describe("Callidus OS API Verification Suite", () => {
  it("serves status snapshot with active profile & version", async () => {
    const { status, body } = await reqJson("/api/status");
    assert.equal(status, 200);
    assert.equal(body.activeProfile.id, "personal");
    assert.ok(Array.isArray(body.profiles.items));
    assert.equal(body.profiles.items.length, 3);
  });

  it("supports isolated profile switching, policy updates, and Burner wipe", async () => {
    const initial = await reqJson("/api/profiles");
    assert.equal(initial.status, 200);
    assert.equal(initial.body.activeId, "personal");

    // Reject unknown profile
    const invalid = await reqJson("/api/profiles/switch", {
      method: "POST",
      body: JSON.stringify({ profileId: "root_admin" }),
    });
    assert.equal(invalid.status, 400);

    // Switch to Burner -> sensors restricted
    const toBurner = await reqJson("/api/profiles/switch", {
      method: "POST",
      body: JSON.stringify({ profileId: "burner" }),
    });
    assert.equal(toBurner.status, 200);
    assert.equal(toBurner.body.profile.id, "burner");
    assert.equal(toBurner.body.status.sensors.camera, false);
    assert.equal(toBurner.body.status.sensors.mic, false);

    // Add volatile Burner note & wipe cleanly
    const noteRes = await reqJson("/api/profiles/burner/note", {
      method: "POST",
      body: JSON.stringify({ text: "Temporary transit PIN 1357" }),
    });
    assert.equal(noteRes.status, 200);
    assert.equal(noteRes.body.profiles.burnerNotesCount, 1);

    const wipeRes = await reqJson("/api/profiles/burner/wipe", { method: "POST" });
    assert.equal(wipeRes.status, 200);
    assert.equal(wipeRes.body.wiped, true);
    assert.equal(wipeRes.body.clearedCount, 1);
    assert.equal(wipeRes.body.profiles.burnerNotesCount, 0);

    // Update Work profile policy
    const upd = await reqJson("/api/profiles/update", {
      method: "POST",
      body: JSON.stringify({ profileId: "work", networkMode: "paranoid", clipboardIsolated: true }),
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.profile.networkMode, "paranoid");

    // Return to Personal
    const back = await reqJson("/api/profiles/switch", {
      method: "POST",
      body: JSON.stringify({ profileId: "personal" }),
    });
    assert.equal(back.status, 200);
    assert.equal(back.body.profile.id, "personal");
  });

  it("logs live events in the 24-hour permission audit timeline", async () => {
    const toggle = await reqJson("/api/sensors/camera/toggle", { method: "POST" });
    assert.equal(toggle.status, 200);

    const timeline = await reqJson("/api/permissions/audit-timeline?filter=camera");
    assert.equal(timeline.status, 200);
    assert.ok(Array.isArray(timeline.body.events));
    assert.ok(timeline.body.events.length > 0);
    assert.equal(timeline.body.buckets.length, 24);
  });

  it("handles auth challenge, wrong PIN rejection, duress unlock, and lock", async () => {
    const ch = await reqJson("/api/auth/challenge", { method: "POST" });
    assert.equal(ch.status, 200);
    assert.ok(ch.body.challenge);

    const bad = await reqJson("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ pin: "0000" }),
    });
    assert.equal(bad.status, 401);

    const duress = await reqJson("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ pin: "9110" }),
    });
    assert.equal(duress.status, 200);
    assert.equal(duress.body.persona, "decoy");

    const locked = await reqJson("/api/lock", { method: "POST" });
    assert.equal(locked.status, 200);
  });

  it("exposes post-quantum vault encapsulate, decapsulate, and tamper rejection", async () => {
    const enc = await reqJson("/api/crypto/pq-encapsulate", {
      method: "POST",
      body: JSON.stringify({ message: "Callidus verification payload" }),
    });
    assert.equal(enc.status, 200);
    assert.equal(enc.body.postQuantumVault._kemSecret, undefined);
    assert.equal(enc.body.postQuantumVault._dsaSecret, undefined);
    assert.ok(enc.body.envelope.sealedPayload);

    const decOk = await reqJson("/api/crypto/pq-decapsulate", {
      method: "POST",
      body: JSON.stringify({ sealedPayload: enc.body.envelope.sealedPayload }),
    });
    assert.equal(decOk.status, 200);
    assert.equal(decOk.body.verified, true);
    assert.equal(decOk.body.decryptedMessage, "Callidus verification payload");

    const decBad = await reqJson("/api/crypto/pq-decapsulate", {
      method: "POST",
      body: JSON.stringify({ sealedPayload: "AAAAtampered==" }),
    });
    assert.equal(decBad.status, 200);
    assert.equal(decBad.body.verified, false);
    assert.equal(decBad.body.tampered, true);
  });

  it("returns sensor telemetry, calibration, and CPU quota controls", async () => {
    const tel = await reqJson("/api/sensors/telemetry");
    assert.equal(tel.status, 200);
    assert.ok(tel.body.magnetometer && tel.body.gyroscope && tel.body.ambientLight);

    const mode = await reqJson("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode: "moving" }),
    });
    assert.equal(mode.status, 200);

    const cal = await reqJson("/api/sensors/calibrate", { method: "POST" });
    assert.equal(cal.status, 200);

    const quotas = await reqJson("/api/kernel/cpu-quotas");
    assert.equal(quotas.status, 200);
    assert.ok(Array.isArray(quotas.body.cpuQuotas));
  });

  it("triggers notification alerts when custom magnetometer or lux thresholds are exceeded", async () => {
    // Reject invalid threshold input
    const bad = await reqJson("/api/sensors/alerts", {
      method: "POST",
      body: JSON.stringify({ magThresholdUt: "invalid" }),
    });
    assert.equal(bad.status, 400);

    // Ensure clean alert state & low custom thresholds
    await reqJson("/api/sensors/alerts/clear", { method: "POST" });
    await reqJson("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode: "stationary", luxOverride: 150 }),
    });
    const setRes = await reqJson("/api/sensors/alerts", {
      method: "POST",
      body: JSON.stringify({ enabled: true, magThresholdUt: 72, luxThresholdLx: 500, cooldownSec: 5 }),
    });
    assert.equal(setRes.status, 200);
    assert.equal(setRes.body.config.magThresholdUt, 72);
    assert.equal(setRes.body.config.luxThresholdLx, 500);

    // Trigger magnetometer spike
    const magMode = await reqJson("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode: "magnet_near" }),
    });
    assert.equal(magMode.status, 200);
    const magTel = await reqJson("/api/sensors/telemetry");
    assert.equal(magTel.status, 200);
    assert.equal(magTel.body.magnetometer.interference, true);
    assert.ok(magTel.body.alerts.recent.some((a) => a.type === "magnetometer"));

    // Trigger ambient lux spike
    await reqJson("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode: "stationary", luxOverride: 1800 }),
    });
    const luxTel = await reqJson("/api/sensors/telemetry");
    assert.equal(luxTel.status, 200);
    assert.equal(luxTel.body.ambientLight.spike, true);
    assert.ok(luxTel.body.alerts.recent.some((a) => a.type === "ambientLight"));

    // Confirm Hardware Sensors notification reached the notification shade
    const status = await reqJson("/api/status");
    assert.ok(status.body.phone.notifications.some((n) => n.app === "Hardware Sensors"));

    // Restore clean defaults
    await reqJson("/api/sensors/alerts/clear", { method: "POST" });
    await reqJson("/api/sensors/mode", {
      method: "POST",
      body: JSON.stringify({ mode: "handheld", luxOverride: null }),
    });
    const reset = await reqJson("/api/sensors/alerts", {
      method: "POST",
      body: JSON.stringify({ enabled: true, magThresholdUt: 78, luxThresholdLx: 2500, cooldownSec: 12 }),
    });
    assert.equal(reset.status, 200);
  });

  it("enforces independent cryptographic vaults & isolated app vaults per profile", async () => {
    const { body: pData } = await reqJson("/api/profiles");
    const keys = new Set(pData.items.map((p) => p.vault.keyId));
    assert.equal(keys.size, 3, "Each profile must have a unique cryptographic key ID");

    // Store secret in Personal vault (confirm raw key never exposed)
    const encPersonal = await reqJson("/api/profiles/personal/vault", {
      method: "POST",
      body: JSON.stringify({ label: "Home Key", secret: "personal-only-secret-42" }),
    });
    assert.equal(encPersonal.status, 200);
    assert.equal(encPersonal.body.vault._masterKey, undefined);
    assert.equal(encPersonal.body.vault._derivedKey, undefined);
    const itemId = encPersonal.body.item.id;

    // Decrypt with Personal key -> succeeds
    const decOk = await reqJson(`/api/profiles/personal/vault/${itemId}/decrypt`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(decOk.status, 200);
    assert.equal(decOk.body.verified, true);
    assert.equal(decOk.body.plaintext, "personal-only-secret-42");

    // Cross-profile decrypt with Work key -> cryptographically blocked (403)
    const decCross = await reqJson(`/api/profiles/personal/vault/${itemId}/decrypt`, {
      method: "POST",
      body: JSON.stringify({ testAsProfileId: "work" }),
    });
    assert.equal(decCross.status, 403);
    assert.equal(decCross.body.verified, false);
    assert.equal(decCross.body.crossProfileBlocked, true);

    // Burner crypto-shred rotates key fingerprint & increments epoch
    const burnerBefore = (await reqJson("/api/profiles/burner/vault")).body.vault;
    const bEnc = await reqJson("/api/profiles/burner/vault", {
      method: "POST",
      body: JSON.stringify({ label: "Boarding Pass", secret: "ephemeral-token" }),
    });
    assert.equal(bEnc.status, 200);
    assert.equal(bEnc.body.vault.itemCount, 1);

    const wipe = await reqJson("/api/profiles/burner/wipe", { method: "POST" });
    assert.equal(wipe.status, 200);
    assert.equal(wipe.body.clearedVaultItems, 1);
    assert.notEqual(wipe.body.newKeyId, burnerBefore.keyId);
    assert.ok(wipe.body.newKeyEpoch > burnerBefore.epoch);

    // Toggle an app in Work without affecting Personal
    const personalBefore = (await reqJson("/api/profiles/personal/vault")).body.appVault;
    const toggleWork = await reqJson("/api/profiles/work/apps/toggle", {
      method: "POST",
      body: JSON.stringify({ appId: "camera" }),
    });
    assert.equal(toggleWork.status, 200);
    assert.ok(toggleWork.body.profile.appVault.includes("camera"));
    const personalAfter = (await reqJson("/api/profiles/personal/vault")).body.appVault;
    assert.deepEqual(personalAfter, personalBefore);
  });

  it("runs automated sensor accuracy suite covering mag, gyro & light telemetry", async () => {
    const res = await reqJson("/api/sensors/verify", { method: "POST" });
    assert.equal(res.status, 200);
    assert.equal(res.body.passed, true);
    assert.equal(res.body.failedChecks, 0);
    assert.ok(res.body.totalChecks >= 10);
    assert.ok(res.body.sensors.magnetometer && res.body.sensors.gyroscope && res.body.sensors.ambientLight);

    const latest = await reqJson("/api/sensors/verify/latest");
    assert.equal(latest.status, 200);
    assert.equal(latest.body.ran, true);
    assert.equal(latest.body.report.totalChecks, res.body.totalChecks);
  });

  it("serves hashed build-kit artifacts, daemon sources, vendor check, and tarball", async () => {
    const art = await reqJson("/api/platform/artifacts");
    assert.equal(art.status, 200);
    assert.ok(art.body.files.length >= 39);
    const ids = new Set(art.body.files.map((f) => f.id));
    for (const reqId of [
      "daemon-mixnet-c",
      "daemon-san-c",
      "daemon-vault-bp",
      "daemon-vault-c",
      "daemon-ipc-test",
      "sensor-suite",
      "sepolicy-lint",
      "apk-guide",
      "install-guide",
    ]) {
      assert.ok(ids.has(reqId), `Missing artifact ${reqId}`);
    }
    for (const f of art.body.files) {
      assert.equal(f.sha256.length, 64);
      assert.ok(f.bytes > 0);
    }

    const vc = await reqJson("/api/platform/vendor-check?codename=shiba");
    assert.equal(vc.status, 200);
    assert.equal(vc.body.codename, "shiba");

    const kit = await fetch(`${BASE_URL}/api/platform/download-build-kit`);
    assert.equal(kit.status, 200);
    assert.match(kit.headers.get("content-type") || "", /gzip/);
    const buf = await kit.arrayBuffer();
    assert.ok(buf.byteLength > 5000);
  });

  it("exports JSON and formula-safe CSV security audit reports", async () => {
    const jRes = await fetch(`${BASE_URL}/api/permissions/audit-timeline/export?format=json&filter=all`);
    assert.equal(jRes.status, 200);
    assert.match(jRes.headers.get("content-type") || "", /application\/json/);
    const jBody = await jRes.json();
    assert.equal(jBody.schema, "callidus-security-audit-v1");
    assert.ok(jBody.systemPosture && Array.isArray(jBody.events));

    const cRes = await fetch(`${BASE_URL}/api/permissions/audit-timeline/export?format=csv&filter=all`);
    assert.equal(cRes.status, 200);
    assert.match(cRes.headers.get("content-type") || "", /text\/csv/);
    const csv = await cRes.text();
    assert.ok(csv.startsWith("ts,hour_utc,app,category,action,detail"));
  });

  it("creates, persists, downloads, restores, and deletes encrypted backup snapshots", async () => {
    const cfgRes = await reqJson("/api/backups/config", {
      method: "POST",
      body: JSON.stringify({ autoEnabled: true, intervalMinutes: 30, retention: 6 }),
    });
    assert.equal(cfgRes.status, 200);
    assert.equal(cfgRes.body.config.intervalMinutes, 30);

    const created = await reqJson("/api/backups/create", {
      method: "POST",
      body: JSON.stringify({ label: "Test Snapshot", passphrase: "test-pass-123" }),
    });
    assert.equal(created.status, 200);
    const snap = created.body.snapshot;
    assert.equal(snap.cipher, "AES-256-GCM");
    assert.equal(snap.kdf, "PBKDF2-SHA256-100000");

    // Download ciphertext bundle & confirm no plaintext leak
    const dlRes = await fetch(`${BASE_URL}/api/backups/${snap.id}/download`);
    assert.equal(dlRes.status, 200);
    const rawBundle = await dlRes.text();
    assert.ok(rawBundle.includes("callidus-snapshot-v1"));
    assert.ok(!rawBundle.includes("sensorAlerts"));

    // Wrong passphrase rejected
    const badRestore = await reqJson(`/api/backups/${snap.id}/restore`, {
      method: "POST",
      body: JSON.stringify({ passphrase: "wrong-password" }),
    });
    assert.equal(badRestore.status, 400);

    // Valid passphrase restores successfully & saves safety copy
    const okRestore = await reqJson(`/api/backups/${snap.id}/restore`, {
      method: "POST",
      body: JSON.stringify({ passphrase: "test-pass-123" }),
    });
    assert.equal(okRestore.status, 200);
    assert.equal(okRestore.body.restored.id, snap.id);
    assert.ok(okRestore.body.safetySnapshot?.id);

    // Clean up both test snapshot and safety snapshot
    await reqJson(`/api/backups/${snap.id}`, { method: "DELETE" });
    await reqJson(`/api/backups/${okRestore.body.safetySnapshot.id}`, { method: "DELETE" });

    // Confirm local JSON persistence metadata
    const listRes = await reqJson("/api/backups");
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.persistence.file, "data/callidus-state.json");
    assert.ok(listRes.body.persistence.persistedUpdatedAt);
  });

  it("runs SELinux policy lint and fault-injection audit via API", async () => {
    const res = await reqJson("/api/platform/sepolicy-lint", { method: "POST" });
    assert.equal(res.status, 200);
    assert.equal(res.body.schema, "callidus-sepolicy-lint-v1");
    assert.equal(res.body.passed, true);
    assert.equal(res.body.failedChecks, 0);
    assert.ok((res.body.negativeSelfTests || []).every((t) => t.caught));
  });
});
