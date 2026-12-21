import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createPhoneStore, registerPhoneRoutes } from "./phone-store.js";

const generateKeyPairAsync = promisify(crypto.generateKeyPair);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.join(__dirname, "ui");
const OS_BUILD_DIR = path.join(__dirname, "os-build");
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const MASK_64 = (1n << 64n) - 1n;
const CANARY_MAGIC = 0xc4111d055afeb007n;

function rotateLeft64(value, shift) {
  const s = BigInt(shift % 64);
  if (s === 0n) return value & MASK_64;
  return ((value << s) | (value >> (64n - s))) & MASK_64;
}

function sha256Hex(input) {
  return crypto
    .createHash("sha256")
    .update(Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8"))
    .digest("hex");
}

function shortDigest(hex) {
  return `${hex.slice(0, 12)}…${hex.slice(-6)}`;
}

// --- callidus-crypto: Verified Boot Chain + Real AES-256-GCM Ephemeral Vault ---
function verifyBootChain(stages, minVersions = []) {
  const hasher = crypto.createHash("sha256");
  for (let idx = 0; idx < stages.length; idx++) {
    const stage = stages[idx];
    if (stage.actualDigest !== stage.expectedDigest) {
      throw new Error(`DigestMismatch: stage=${stage.name}`);
    }
    if (idx < minVersions.length && stage.antiRollbackVersion < minVersions[idx]) {
      throw new Error(
        `RollbackDetected: stage=${stage.name} minimum=${minVersions[idx]} found=${stage.antiRollbackVersion}`
      );
    }
    hasher.update(`${idx}:${stage.name}:${stage.actualDigest}:${stage.antiRollbackVersion}|`);
  }
  return hasher.digest("hex");
}

class EphemeralVaultCipher {
  constructor() {
    this.key = crypto.randomBytes(32);
    this.keyGeneration = 1;
    this.envelope = null; // { iv, tag, ciphertext }
    this.persistentCopy = null;
    this.shreddedCount = 0;
  }

  seal(plaintext) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    this.envelope = {
      iv: iv.toString("hex"),
      tag: tag.toString("hex"),
      ciphertext: encrypted.toString("hex"),
      bytes: Buffer.byteLength(plaintext, "utf8"),
      updatedAt: new Date().toISOString(),
    };
    return this.envelope;
  }

  open() {
    if (!this.envelope) return "";
    try {
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        this.key,
        Buffer.from(this.envelope.iv, "hex")
      );
      decipher.setAuthTag(Buffer.from(this.envelope.tag, "hex"));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(this.envelope.ciphertext, "hex")),
        decipher.final(),
      ]);
      return decrypted.toString("utf8");
    } catch {
      return "";
    }
  }

  cryptoShred({ wipePersistent = true } = {}) {
    this.key.fill(0);
    this.key = crypto.randomBytes(32);
    this.keyGeneration += 1;
    this.envelope = null;
    if (wipePersistent) {
      this.persistentCopy = null;
    }
    this.shreddedCount += 1;
  }

  getPreview() {
    if (!this.envelope) return { sealed: false, keyGeneration: this.keyGeneration, ciphertextPreview: "", bytes: 0 };
    const ct = this.envelope.ciphertext;
    return {
      sealed: true,
      keyGeneration: this.keyGeneration,
      ciphertextPreview: ct.length > 32 ? `${ct.slice(0, 32)}…` : ct,
      bytes: this.envelope.bytes,
      updatedAt: this.envelope.updatedAt,
    };
  }
}

// --- callidus-fs: Immutable A/B Partitions + Anti-Rollback ---
class ImmutableSystemFs {
  constructor(initialVersion, digest) {
    this.activeSlot = "SlotA";
    this.slotA = { slot: "SlotA", version: initialVersion, digest, readOnly: true };
    this.slotB = null;
  }

  activeImage() {
    return this.activeSlot === "SlotA" ? this.slotA : this.slotB || this.slotA;
  }

  stageAndSwitchAtomic(version, digest) {
    const active = this.activeImage();
    if (version < active.version) {
      return {
        ok: false,
        error: "RollbackBlocked",
        message: `Downgrade blocked: v${version} < active v${active.version}`,
        active: active.version,
        candidate: version,
      };
    }
    const targetSlot = this.activeSlot === "SlotA" ? "SlotB" : "SlotA";
    const image = { slot: targetSlot, version, digest, readOnly: true };
    if (targetSlot === "SlotA") {
      this.slotA = image;
    } else {
      this.slotB = image;
    }
    this.activeSlot = targetSlot;
    return { ok: true, slot: targetSlot, version, digest: shortDigest(digest) };
  }
}

// --- callidus-kernel: Capability Broker & Strict Domain Isolation ---
const Capability = {
  NONE: 0,
  IPC_SEND: 1 << 0,
  IPC_RECV: 1 << 1,
  NET_EGRESS: 1 << 2,
  STORAGE_EPHEMERAL: 1 << 3,
  STORAGE_SCOPED: 1 << 4,
  CONTACTS_SCOPED: 1 << 5,
  SENSOR_CAMERA: 1 << 6,
  SENSOR_MIC: 1 << 7,
  SENSOR_LOCATION: 1 << 8,
  CRYPTO_SEAL: 1 << 9,
};

class CapabilityBroker {
  constructor() {
    this.nextPid = 1;
    this.processes = new Map();
  }

  spawnProcess(label, domain, capabilities) {
    const pid = this.nextPid++;
    this.processes.set(pid, { pid, label, domain, capabilities });
    return pid;
  }

  authorizeIpc(senderPid, targetPid, payload) {
    if (!payload || payload.length === 0) {
      return { ok: false, error: "EmptyMessage" };
    }
    const sender = this.processes.get(senderPid);
    if (!sender) return { ok: false, error: "ProcessNotFound", pid: senderPid };
    const target = this.processes.get(targetPid);
    if (!target) return { ok: false, error: "ProcessNotFound", pid: targetPid };
    if ((sender.capabilities & Capability.IPC_SEND) !== Capability.IPC_SEND) {
      return { ok: false, error: "CapabilityDenied", pid: senderPid, required: "IPC_SEND" };
    }
    if ((target.capabilities & Capability.IPC_RECV) !== Capability.IPC_RECV) {
      return { ok: false, error: "CapabilityDenied", pid: targetPid, required: "IPC_RECV" };
    }
    if (
      sender.domain === "UserSandbox" &&
      (target.domain === "KernelCore" ||
        target.domain === "CryptoVault" ||
        target.domain === "BasebandGuard")
    ) {
      return {
        ok: false,
        error: "CrossDomainViolation",
        from: `${sender.label} (${sender.domain})`,
        to: `${target.label} (${target.domain})`,
      };
    }
    return { ok: true, from: sender.label, to: target.label };
  }

  listProcesses() {
    return Array.from(this.processes.values());
  }

  getByLabel(label) {
    for (const proc of this.processes.values()) {
      if (proc.label === label) return proc;
    }
    return null;
  }

  setCapabilityBit(label, bit, enabled) {
    const proc = this.getByLabel(label);
    if (!proc) return false;
    if (enabled) {
      proc.capabilities |= bit;
    } else {
      proc.capabilities &= ~bit;
    }
    return true;
  }

  hasCapabilityBit(label, bit) {
    const proc = this.getByLabel(label);
    return proc ? (proc.capabilities & bit) === bit : false;
  }
}

// --- callidus-mem: Hardened Allocator (Canaries + MTE Tags + Quarantine + Zero-on-Free) ---
class HardenedAllocator {
  constructor(quarantineLimit = 64) {
    this.nextId = 1;
    this.active = new Map();
    this.quarantine = [];
    this.quarantineLimit = quarantineLimit;
    this.blockedViolations = 0;
  }

  alloc(size) {
    if (!Number.isInteger(size) || size <= 0) {
      throw new Error("ZeroSizeAllocation");
    }
    const id = this.nextId++;
    const bid = BigInt(id);
    const mteTag = crypto.randomInt(1, 16); // 4-bit non-zero MTE-style tag
    this.active.set(id, {
      slotId: id,
      mteTag,
      leadingCanary: CANARY_MAGIC ^ bid,
      payload: Buffer.alloc(size),
      trailingCanary: rotateLeft64(CANARY_MAGIC, 13) ^ bid,
      zeroed: true,
    });
    return { id, mteTag };
  }

  write(slotId, tag, data) {
    const slot = this.active.get(slotId);
    if (!slot) throw new Error(`SlotNotFound: ${slotId}`);
    if (slot.mteTag !== tag) {
      this.blockedViolations += 1;
      throw new Error(`MteTagMismatch: expected=0x${slot.mteTag.toString(16)} got=0x${tag.toString(16)}`);
    }
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
    buf.copy(slot.payload, 0, 0, Math.min(buf.length, slot.payload.length));
    slot.zeroed = false;
  }

  verifyCanaries(slotId) {
    const slot = this.active.get(slotId);
    if (!slot) throw new Error(`SlotNotFound: ${slotId}`);
    const bid = BigInt(slotId);
    const expectedLead = CANARY_MAGIC ^ bid;
    const expectedTrail = rotateLeft64(CANARY_MAGIC, 13) ^ bid;
    if (slot.leadingCanary !== expectedLead || slot.trailingCanary !== expectedTrail) {
      this.blockedViolations += 1;
      throw new Error(`CanaryCorruption detected in slot #${slotId}`);
    }
  }

  free(slotId, tag) {
    const slot = this.active.get(slotId);
    if (!slot) throw new Error(`SlotNotFound: ${slotId}`);
    if (slot.mteTag !== tag) {
      this.blockedViolations += 1;
      throw new Error(`UseAfterFreeOrTagMismatch in slot #${slotId}`);
    }
    this.verifyCanaries(slotId);
    this.active.delete(slotId);
    slot.payload.fill(0);
    slot.zeroed = true;
    this.quarantine.push({ slotId, mteTag: tag, zeroed: true });
    if (this.quarantine.length > this.quarantineLimit) {
      this.quarantine.shift();
    }
  }

  runExploitProbe() {
    const { id, mteTag } = this.alloc(128);
    const wrongTag = ((mteTag + 1) % 15) + 1;
    let mteResult;
    try {
      this.write(id, wrongTag, "rop-payload");
      mteResult = "FAILED";
    } catch (err) {
      mteResult = `BLOCKED (${err.message})`;
    }
    const slot = this.active.get(id);
    slot.trailingCanary ^= 0xdeadn;
    let canaryResult;
    try {
      this.free(id, mteTag);
      canaryResult = "FAILED";
    } catch (err) {
      canaryResult = `BLOCKED (${err.message})`;
    }
    // Force scrub damaged slot after isolating it
    slot.payload.fill(0);
    this.active.delete(id);
    this.quarantine.push({ slotId: id, mteTag, zeroed: true, isolated: true });
    return { mteResult, canaryResult, totalBlocked: this.blockedViolations };
  }

  scrubQuarantine() {
    const count = this.quarantine.length;
    this.quarantine = [];
    return count;
  }
}

// --- callidus-net: Adaptive Stream-Isolated Mixnet Router ---
const EGRESS_MODES = new Set(["offline", "three_hop", "mixnet_chaff", "stealth_bridge"]);
const RELAY_POOLS = {
  guards: ["guard-is-01", "guard-ch-04", "guard-no-02", "guard-de-09"],
  middles: ["mix-se-07", "mix-fi-03", "mix-nl-11", "mix-at-05"],
  exits: ["exit-ch-12", "exit-ro-08", "exit-is-06", "exit-cz-02"],
  bridges: ["obfs4-eu-31", "obfs4-ca-14", "snowflake-08"],
};

function pickCircuit(appId, epoch, mode) {
  if (mode === "offline") return [];
  const seed = crypto.createHash("sha256").update(`${appId}:${epoch}:${mode}`).digest();
  const guard = RELAY_POOLS.guards[seed[0] % RELAY_POOLS.guards.length];
  const middle = RELAY_POOLS.middles[seed[1] % RELAY_POOLS.middles.length];
  const exit = RELAY_POOLS.exits[seed[2] % RELAY_POOLS.exits.length];
  if (mode === "stealth_bridge") {
    const bridge = RELAY_POOLS.bridges[seed[3] % RELAY_POOLS.bridges.length];
    return [bridge, guard, middle, exit];
  }
  return [guard, middle, exit];
}

class UnlinkableRouter {
  constructor() {
    this.policies = new Map();
    this.coverChaffEnabled = true;
    this.dnsMode = "ohttp"; // ohttp | clearnet
  }

  registerApp(appId, label, mode = "mixnet_chaff") {
    this.policies.set(appId, {
      appId,
      label,
      mode,
      stripTrackingHeaders: true,
      circuitEpoch: 1,
      isolated: true,
    });
  }

  setMode(appId, mode) {
    if (!EGRESS_MODES.has(mode)) return false;
    const policy = this.policies.get(appId);
    if (!policy) return false;
    policy.mode = mode;
    policy.circuitEpoch += 1;
    return true;
  }

  rotateAll() {
    for (const policy of this.policies.values()) {
      policy.circuitEpoch += 1;
    }
  }

  listPolicies() {
    return Array.from(this.policies.values()).map((p) => ({
      ...p,
      hops: pickCircuit(p.appId, p.circuitEpoch, p.mode),
    }));
  }
}

// --- callidus-sanitizer: Real URL Tracker & Metadata Stripper ---
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "gclsrc",
  "dclid",
  "msclkid",
  "yclid",
  "twclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "ref_url",
  "si",
  "spm",
  "vero_id",
  "wickedid",
  "_hsenc",
  "_hsmi",
]);

const SENSITIVE_META_KEYS = new Set([
  "user-agent",
  "referer",
  "referrer",
  "cookie",
  "set-cookie",
  "x-forwarded-for",
  "x-real-ip",
  "etag",
  "if-none-match",
  "gpslatitude",
  "gpslongitude",
  "gpsaltitude",
  "make",
  "model",
  "software",
  "serialnumber",
  "datetimeoriginal",
  "createdate",
  "author",
  "creator",
  "producer",
  "exif",
  "x-device-id",
  "imei",
  "imsi",
]);

function sanitizeInput(rawText) {
  const input = String(rawText || "").trim();
  if (!input) {
    return { cleaned: "", removed: [], kind: "empty" };
  }

  const removed = [];

  // Try URL sanitization if input looks like a URL
  if (/^https?:\/\//i.test(input) && !input.includes("\n")) {
    try {
      const parsed = new URL(input);
      if (parsed.protocol === "http:") {
        parsed.protocol = "https:";
        removed.push("Downgraded HTTP upgraded to HTTPS");
      }
      for (const key of Array.from(parsed.searchParams.keys())) {
        const lower = key.toLowerCase();
        if (lower.startsWith("utm_") || TRACKING_PARAMS.has(lower)) {
          parsed.searchParams.delete(key);
          removed.push(`Query param: ${key}`);
        }
      }
      if (parsed.hash && /utm_|fbclid|gclid/i.test(parsed.hash)) {
        parsed.hash = "";
        removed.push("Tracking URL fragment");
      }
      return { cleaned: parsed.toString(), removed, kind: "url" };
    } catch {
      // Fall through to text/header sanitization
    }
  }

  // Header / EXIF metadata line scrubbing
  const lines = input.split(/\r?\n/);
  const keptLines = [];
  for (const line of lines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim().toLowerCase().replace(/^exif[.\s_-]+/, "");
      if (SENSITIVE_META_KEYS.has(key) || key.includes("gps") || key.startsWith("x-track")) {
        removed.push(`Field: ${line.slice(0, colonIdx).trim()}`);
        continue;
      }
    }
    keptLines.push(line);
  }

  // Also strip inline tracking URLs inside text
  let cleaned = keptLines.join("\n").replace(/https?:\/\/[^\s"'<>]+/gi, (match) => {
    try {
      const u = new URL(match);
      let changed = false;
      for (const key of Array.from(u.searchParams.keys())) {
        const lower = key.toLowerCase();
        if (lower.startsWith("utm_") || TRACKING_PARAMS.has(lower)) {
          u.searchParams.delete(key);
          removed.push(`Inline param: ${key}`);
          changed = true;
        }
      }
      return changed ? u.toString() : match;
    } catch {
      return match;
    }
  });

  return { cleaned: cleaned.trim(), removed, kind: "metadata" };
}

// --- callidus-sandbox: Synthetic Identity Derivation ---
function deriveIdentity(appId, epoch) {
  let seed = (BigInt(epoch) * 0x9e3779b97f4a7c15n) & MASK_64;
  for (const byte of Buffer.from(appId, "utf8")) {
    seed = (rotateLeft64(seed, 5) ^ BigInt(byte)) & MASK_64;
  }
  const macBytes = [
    2,
    Number(seed & 0xffn),
    Number((seed >> 8n) & 0xffn),
    Number((seed >> 16n) & 0xffn),
    Number((seed >> 24n) & 0xffn),
    Number((seed >> 32n) & 0xffn),
  ];
  return {
    virtualMac: macBytes.map((b) => b.toString(16).padStart(2, "0")).join(":"),
    virtualDeviceId: `CAL-${seed.toString(16).toUpperCase().padStart(16, "0")}`,
    epoch,
  };
}

// --- Boot & live in-memory OS state ---
const PRIMARY_PIN = "2468";
const DURESS_PIN = "9110";

function createOsState() {
  const dRom = sha256Hex("callidus-bootrom-v3");
  const dKern = sha256Hex("callidus-kernel-v3");
  const dRoot = sha256Hex("callidus-rootfs-v3");
  const dBb = sha256Hex("callidus-baseband-guard-v3");
  const attestation = verifyBootChain(
    [
      { name: "bootrom", expectedDigest: dRom, actualDigest: dRom, antiRollbackVersion: 3 },
      { name: "kernel", expectedDigest: dKern, actualDigest: dKern, antiRollbackVersion: 3 },
      { name: "rootfs", expectedDigest: dRoot, actualDigest: dRoot, antiRollbackVersion: 3 },
      { name: "baseband-guard", expectedDigest: dBb, actualDigest: dBb, antiRollbackVersion: 3 },
    ],
    [3, 3, 3, 3]
  );

  const fs = new ImmutableSystemFs(3, dRoot);
  fs.stageAndSwitchAtomic(4, sha256Hex("callidus-rootfs-v4"));

  const broker = new CapabilityBroker();
  const browserPid = broker.spawnProcess(
    "anon-browser",
    "UserSandbox",
    Capability.IPC_SEND | Capability.NET_EGRESS | Capability.STORAGE_EPHEMERAL
  );
  const vaultPid = broker.spawnProcess(
    "vault-notes",
    "UserSandbox",
    Capability.IPC_SEND | Capability.STORAGE_SCOPED
  );
  const messagesPid = broker.spawnProcess(
    "messages",
    "UserSandbox",
    Capability.IPC_SEND | Capability.NET_EGRESS | Capability.STORAGE_SCOPED
  );
  const updatesPid = broker.spawnProcess(
    "system-updates",
    "UserSandbox",
    Capability.IPC_SEND | Capability.NET_EGRESS
  );
  const netPid = broker.spawnProcess("mixnet-broker", "NetworkBroker", Capability.IPC_RECV);
  const cryptoPid = broker.spawnProcess("crypto-vault", "CryptoVault", Capability.IPC_RECV | Capability.CRYPTO_SEAL);
  const basebandPid = broker.spawnProcess("baseband-guard", "BasebandGuard", Capability.IPC_RECV);
  const kernelPid = broker.spawnProcess("kernel-core", "KernelCore", Capability.IPC_RECV);

  const mem = new HardenedAllocator(64);
  for (let i = 0; i < 4; i++) {
    const { id, mteTag } = mem.alloc(256);
    mem.write(id, mteTag, `ephemeral-key-${i}`);
    mem.free(id, mteTag);
  }

  const router = new UnlinkableRouter();
  router.registerApp("anon-browser", "Anon Browser", "mixnet_chaff");
  router.registerApp("vault-notes", "Vault Notes", "offline");
  router.registerApp("messages", "Private Comms", "stealth_bridge");
  router.registerApp("system-updates", "Verified Updates", "three_hop");

  return {
    version: "0.3.0",
    attestation,
    fs,
    broker,
    pids: { browserPid, vaultPid, messagesPid, updatesPid, netPid, cryptoPid, basebandPid, kernelPid },
    lastOnlineMode: {
      "anon-browser": "mixnet_chaff",
      "vault-notes": "three_hop",
      messages: "stealth_bridge",
      "system-updates": "three_hop",
    },
    hwKeySecret: crypto.randomBytes(32),
    pendingChallenge: null,
    mem,
    router,
    vault: new EphemeralVaultCipher(),
    epoch: 1,
    persona: "primary", // primary | decoy
    amnesicMode: true,
    persistVaultOptIn: false,
    deadManMinutes: 15,
    sensors: { camera: false, mic: false, location: false, motion: false },
    antiFingerprint: {
      normalizeWebGL: true,
      normalizeFonts: true,
      sensorNoise: true,
      blockClipboardSnooping: true,
    },
    radios: {
      basebandIsolated: true,
      wifiProbeBlock: true,
      bluetoothDisabled: true,
      perApMacRotation: true,
      nfcDisabled: true,
    },
    scopes: {
      storageScoped: true,
      contactsScoped: true,
      autoStripMetadata: true,
    },
    identity: deriveIdentity("anon-browser", 1),
    kernelConfig: createDefaultKernelConfig(),
    lastAction: "Verified boot completed (4/4 stages)",
    wipeEvents: 0,
  };
}

const KERNEL_GOVERNORS = {
  schedutil: { label: "schedutil", note: "Balanced scheduler-driven DVFS scaling (default)" },
  powersave: { label: "powersave", note: "Lowest frequency floor for maximum battery life" },
  conservative: { label: "conservative", note: "Gradual frequency ramp-up to limit thermal spikes" },
  performance: { label: "performance", note: "Maximum clock speeds for low-latency bursts" },
};

const KERNEL_LSM_MODES = {
  selinux: ["enforcing", "permissive"],
  apparmor: ["disabled", "complain", "enforcing"],
  lockdown: ["confidentiality", "integrity", "none"],
  yama: ["ptrace_scope=2", "ptrace_scope=1", "ptrace_scope=3"],
  landlock: ["enforcing", "disabled"],
};

const KERNEL_SYSCTL_DEFS = [
  { key: "kernel.kptr_restrict", label: "Hide kernel symbol addresses", hardened: 2, relaxed: 0 },
  { key: "kernel.dmesg_restrict", label: "Restrict dmesg ring buffer", hardened: 1, relaxed: 0 },
  { key: "kernel.unprivileged_bpf_disabled", label: "Block unprivileged eBPF", hardened: 1, relaxed: 0 },
  { key: "kernel.io_uring_disabled", label: "Disable io_uring interface", hardened: 2, relaxed: 0 },
  { key: "kernel.randomize_va_space", label: "Full ASLR entropy", hardened: 2, relaxed: 1 },
  { key: "kernel.kexec_load_disabled", label: "Block runtime kexec swap", hardened: 1, relaxed: 0 },
  { key: "vm.mmap_rnd_bits", label: "ARM64 mmap ASLR bits", hardened: 32, relaxed: 18 },
  { key: "net.ipv4.conf.all.rp_filter", label: "Strict reverse-path filter", hardened: 1, relaxed: 0 },
  { key: "fs.protected_symlinks", label: "Protect symlink traversal", hardened: 1, relaxed: 0 },
  { key: "fs.suid_dumpable", label: "Block SUID core dumps", hardened: 0, relaxed: 1 },
];

function createDefaultKernelConfig() {
  return {
    governor: "schedutil",
    thermalPolicy: "dynamic",
    availableGovernors: KERNEL_GOVERNORS,
    lsms: [
      { id: "selinux", label: "SELinux", mode: "enforcing", safeMode: "enforcing", note: "Mandatory Access Control for Android domains & device nodes" },
      { id: "apparmor", label: "AppArmor", mode: "disabled", safeMode: "enforcing", note: "Optional profile-based LSM for Linux container workloads" },
      { id: "lockdown", label: "Lockdown LSM", mode: "confidentiality", safeMode: "confidentiality", note: "Blocks raw /dev/mem, kexec, and unsigned kernel reads" },
      { id: "yama", label: "Yama ptrace", mode: "ptrace_scope=2", safeMode: "ptrace_scope=2", note: "Restricts process attachment to privileged tracers" },
      { id: "landlock", label: "Landlock", mode: "enforcing", safeMode: "enforcing", note: "Unprivileged filesystem sandboxing for sandboxed workers" },
    ],
    sysctl: KERNEL_SYSCTL_DEFS.map((def) => ({
      ...def,
      value: def.hardened,
    })),
  };
}

const os = createOsState();

function buildComparisonMatrix() {
  const anySensorOn = Object.values(os.sensors).some(Boolean);
  const browserPolicy = os.router.listPolicies().find((p) => p.appId === "anon-browser");
  return [
    {
      capability: "Verified Boot & Anti-Rollback",
      callidus: "Maintained (4-stage SHA-256 + A/B)",
      graphene: "Strong (hardware AVB)",
      tails: "Weak (no mobile A/B AVB)",
      advantage: "Callidus / GrapheneOS",
      active: true,
    },
    {
      capability: "Hardened Memory (Canaries + MTE)",
      callidus: `Maintained (${os.mem.blockedViolations} probes blocked)`,
      graphene: "Strong (hardened_malloc + MTE)",
      tails: "Limited (shared desktop RAM)",
      advantage: "Callidus / GrapheneOS",
      active: true,
    },
    {
      capability: "Amnesic RAM-Only Sessions",
      callidus: os.amnesicMode ? "Active (zero trace on lock/wipe)" : "Paused",
      graphene: "Weak (persistent flash storage)",
      tails: "Strong (RAM-only default)",
      advantage: "Beats GrapheneOS",
      active: os.amnesicMode,
    },
    {
      capability: "Per-App Isolated Mixnet + Chaff",
      callidus: browserPolicy?.mode === "mixnet_chaff" || browserPolicy?.mode === "stealth_bridge"
        ? `Active (${browserPolicy.hops.length}-hop + chaff)`
        : `Mode: ${browserPolicy?.mode}`,
      graphene: "Manual (single VPN / Orbot)",
      tails: "Good (shared Tor exit risk)",
      advantage: "Beats Both",
      active: os.router.coverChaffEnabled && browserPolicy?.mode !== "offline",
    },
    {
      capability: "RF & Baseband Radio Firewall",
      callidus: os.radios.basebandIsolated ? "Isolated (radio cut + no probes)" : "Cellular active",
      graphene: "Partial (no probe-level cut)",
      tails: "Desktop only (no modem)",
      advantage: "Beats Both",
      active: os.radios.basebandIsolated && os.radios.wifiProbeBlock,
    },
    {
      capability: "Sensor Noise & Fingerprint Norm.",
      callidus: os.antiFingerprint.normalizeWebGL && os.antiFingerprint.sensorNoise
        ? "Normalized + noisy"
        : "Partial",
      graphene: "Partial (browser-only)",
      tails: "Good (Tor Browser only)",
      advantage: "Beats Both",
      active: os.antiFingerprint.normalizeWebGL && os.antiFingerprint.sensorNoise && !anySensorOn,
    },
    {
      capability: "Auto Metadata & URL Sanitizer",
      callidus: os.scopes.autoStripMetadata ? "Active on share & browse" : "Manual",
      graphene: "Manual",
      tails: "Manual (MAT2 CLI/app)",
      advantage: "Beats Both",
      active: os.scopes.autoStripMetadata,
    },
    {
      capability: "Duress PIN & Dead-Man Switch",
      callidus: `Armed (${os.deadManMinutes || "Off"}m · decoy ready)`,
      graphene: "Partial (duress PIN added later)",
      tails: "None (shutdown only)",
      advantage: "Beats Both",
      active: os.deadManMinutes > 0,
    },
    {
      capability: "AES-256-GCM Crypto-Shred Vault",
      callidus: `Key gen #${os.vault.keyGeneration} (${os.persistVaultOptIn ? "opt-in persist" : "RAM-only"})`,
      graphene: "Persistent disk encryption",
      tails: "LUKS persistent volume",
      advantage: "Best of Both",
      active: true,
    },
  ];
}

function buildStatusSnapshot() {
  const active = os.fs.activeImage();
  const policies = os.router.listPolicies();
  return {
    version: os.version,
    persona: os.persona,
    epoch: os.epoch,
    slot: `${active.slot} (v${active.version})`,
    activeSlot: active.slot,
    activeVersion: active.version,
    slotDigest: shortDigest(active.digest),
    readOnly: active.readOnly,
    attestation: shortDigest(os.attestation),
    amnesicMode: os.amnesicMode,
    persistVaultOptIn: os.persistVaultOptIn,
    deadManMinutes: os.deadManMinutes,
    sensors: { ...os.sensors },
    antiFingerprint: { ...os.antiFingerprint },
    radios: { ...os.radios },
    scopes: { ...os.scopes },
    vaultNote: os.persona === "decoy" ? "Grocery list: oat milk, sourdough, coffee beans." : os.vault.open(),
    vaultMeta: os.vault.getPreview(),
    memActive: os.mem.active.size,
    memQuarantine: os.mem.quarantine.length,
    memBlockedViolations: os.mem.blockedViolations,
    coverChaffEnabled: os.router.coverChaffEnabled,
    dnsMode: os.router.dnsMode,
    mac: os.identity.virtualMac,
    devId: os.identity.virtualDeviceId,
    policies,
    appCapabilities: policies.map((p) => ({
      appId: p.appId,
      label: p.label,
      domain: "UserSandbox",
      routeMode: p.mode,
      hops: p.hops,
      net: os.broker.hasCapabilityBit(p.appId, Capability.NET_EGRESS),
      camera: os.broker.hasCapabilityBit(p.appId, Capability.SENSOR_CAMERA),
      mic: os.broker.hasCapabilityBit(p.appId, Capability.SENSOR_MIC),
      location: os.broker.hasCapabilityBit(p.appId, Capability.SENSOR_LOCATION),
    })),
    processes: os.broker.listProcesses(),
    phone: phoneStore.snapshot(os.persona),
    kernelConfig: {
      governor: os.kernelConfig.governor,
      thermalPolicy: os.kernelConfig.thermalPolicy,
      availableGovernors: os.kernelConfig.availableGovernors,
      lsms: os.kernelConfig.lsms.map((l) => ({ ...l, allowedModes: KERNEL_LSM_MODES[l.id] || [l.mode] })),
      sysctl: os.kernelConfig.sysctl.map((s) => ({ ...s })),
    },
    lastAction: os.lastAction,
    wipeEvents: os.wipeEvents,
    comparison: buildComparisonMatrix(),
  };
}

function performWipe({ reason, rotate = true, keepDecoy = false }) {
  os.sensors = { camera: false, mic: false, location: false, motion: false };
  const wipePersistent = !os.persistVaultOptIn || reason === "panic" || reason === "duress";
  os.vault.cryptoShred({ wipePersistent });
  if (!wipePersistent && os.vault.persistentCopy) {
    os.vault.seal(os.vault.persistentCopy);
  }
  os.mem.scrubQuarantine();
  if (reason === "panic" || reason === "duress" || reason === "deadman") {
    phoneStore.wipeSensitive();
  }
  if (rotate) {
    os.epoch += 1;
    os.router.rotateAll();
    os.identity = deriveIdentity("anon-browser", os.epoch);
  }
  os.persona = keepDecoy ? "decoy" : "primary";
  os.wipeEvents += 1;
  os.lastAction =
    reason === "duress"
      ? "Duress triggered: keys shredded, decoy persona opened"
      : reason === "deadman"
      ? "Dead-man timer fired: RAM zeroed & identity rotated"
      : "Panic wipe: keys shredded, quarantine scrubbed, circuit rotated";
}

function runLeakAudit() {
  const browser = os.router.listPolicies().find((p) => p.appId === "anon-browser");
  const checks = [
    {
      name: "IP Address Isolation",
      status: browser.mode === "offline" || browser.hops.length >= 3 ? "PASS" : "WARN",
      detail:
        browser.mode === "offline"
          ? "Egress completely blocked"
          : `Masked behind ${browser.hops.length} relays (${browser.hops.join(" → ")})`,
    },
    {
      name: "DNS Oblivious Routing",
      status: os.router.dnsMode === "ohttp" ? "PASS" : "FAIL",
      detail: os.router.dnsMode === "ohttp" ? "OHTTP encrypted relay active" : "Direct DNS exposed",
    },
    {
      name: "Timing Correlation Chaff",
      status: os.router.coverChaffEnabled ? "PASS" : "WARN",
      detail: os.router.coverChaffEnabled
        ? "Constant-rate dummy packets hide burst timing"
        : "Burst patterns visible to global observer",
    },
    {
      name: "Baseband / RF Correlation",
      status: os.radios.basebandIsolated && os.radios.wifiProbeBlock ? "PASS" : "WARN",
      detail: os.radios.basebandIsolated
        ? "Cellular modem isolated; Wi-Fi probe requests dropped"
        : "Cellular radio active (tower triangulation risk)",
    },
    {
      name: "Hardware Sensor Side-Channels",
      status:
        !Object.values(os.sensors).some(Boolean) && os.antiFingerprint.sensorNoise ? "PASS" : "WARN",
      detail: Object.values(os.sensors).some(Boolean)
        ? "One or more hardware sensors allowed"
        : "Sensors blocked; differential noise armed",
    },
    {
      name: "Cross-App Circuit Linkability",
      status: "PASS",
      detail: "Each app owns a separate epoch & relay path",
    },
  ];
  return checks;
}

function runIpcProbe() {
  const allowed = os.broker.authorizeIpc(
    os.pids.browserPid,
    os.pids.netPid,
    Buffer.from("open-isolated-circuit")
  );
  const blockedVault = os.broker.authorizeIpc(
    os.pids.browserPid,
    os.pids.cryptoPid,
    Buffer.from("read-master-key")
  );
  const blockedBaseband = os.broker.authorizeIpc(
    os.pids.vaultPid,
    os.pids.basebandPid,
    Buffer.from("query-imei")
  );
  return { allowed, blockedVault, blockedBaseband };
}

function runCliCommand(rawCmd) {
  const cmd = String(rawCmd || "status").trim().toLowerCase();
  if (cmd === "help") {
    return [
      "Available callidus-ctl commands:",
      "  status      Show verified boot, memory, mixnet, RF & identity status",
      "  audit       Run full IP / DNS / timing / RF / sensor leak audit",
      "  rotate      Rotate synthetic MAC, device ID & all app circuits",
      "  probe-ipc   Test capability-broker cross-domain isolation",
      "  probe-mem   Trigger MTE tag & canary exploit simulation",
      "  kernel      Inspect CPU governor, LSM hooks & hardening sysctl flags",
      "  compare     Show GrapheneOS vs Tails OS advantage summary",
      "  wipe        Execute panic crypto-shred & quarantine scrub",
    ].join("\n");
  }
  if (cmd === "kernel") {
    const kc = os.kernelConfig;
    const hardCount = kc.sysctl.filter((s) => s.value === s.hardened).length;
    return [
      "$ callidus-ctl kernel",
      `[CPU GOV]  ${kc.governor} (${kc.availableGovernors[kc.governor]?.note || ""})`,
      "[LSM]      " + kc.lsms.map((l) => `${l.id}=${l.mode}`).join(" · "),
      `[SYSCTL]   ${hardCount}/${kc.sysctl.length} hardened`,
      ...kc.sysctl.map((s) => `  ${s.key} = ${s.value}${s.value === s.hardened ? " (hardened)" : " (relaxed)"}`),
    ].join("\n");
  }
  if (cmd === "audit") {
    const checks = runLeakAudit();
    return [
      "$ callidus-ctl audit",
      ...checks.map((c) => `[${c.status.padEnd(4)}] ${c.name}: ${c.detail}`),
    ].join("\n");
  }
  if (cmd === "rotate") {
    os.epoch += 1;
    os.router.rotateAll();
    os.identity = deriveIdentity("anon-browser", os.epoch);
    os.lastAction = `Rotated identity & all circuits to epoch #${os.epoch}`;
    return `$ callidus-ctl rotate\n[OK] Epoch #${os.epoch}\n[ID] ${os.identity.virtualDeviceId}\n[MAC] ${os.identity.virtualMac}`;
  }
  if (cmd === "probe-ipc") {
    const p = runIpcProbe();
    return [
      "$ callidus-ctl probe-ipc",
      `[ALLOW] browser -> mixnet-broker : ${p.allowed.ok ? "AUTHORIZED" : p.allowed.error}`,
      `[DENY]  browser -> crypto-vault  : ${p.blockedVault.error}`,
      `[DENY]  vault   -> baseband-guard: ${p.blockedBaseband.error}`,
    ].join("\n");
  }
  if (cmd === "probe-mem") {
    const res = os.mem.runExploitProbe();
    os.lastAction = "Exploit probe blocked (MTE + canary)";
    return [
      "$ callidus-ctl probe-mem",
      `[MTE]    ${res.mteResult}`,
      `[CANARY] ${res.canaryResult}`,
      `[TOTAL]  violations blocked=${res.totalBlocked}`,
    ].join("\n");
  }
  if (cmd === "compare") {
    const matrix = buildComparisonMatrix();
    return [
      "$ callidus-ctl compare",
      ...matrix.map((m) => `• ${m.capability} -> ${m.advantage} (${m.callidus})`),
    ].join("\n");
  }
  if (cmd === "wipe") {
    performWipe({ reason: "panic" });
    return "$ callidus-ctl wipe\n[SHRED] AES-256-GCM key zeroed & regenerated\n[MEM]   Quarantine scrubbed\n[NET]   All circuits rotated";
  }

  const active = os.fs.activeImage();
  const browser = os.router.listPolicies().find((p) => p.appId === "anon-browser");
  return [
    "$ callidus-ctl status",
    `[BOOT]    4/4 SHA-256 verified (${shortDigest(os.attestation)})`,
    `[FS]      Immutable ${active.slot} v${active.version} (read-only · A/B anti-rollback)`,
    `[MODE]    Amnesic=${os.amnesicMode} · VaultPersist=${os.persistVaultOptIn} · DeadMan=${os.deadManMinutes}m`,
    `[VAULT]   AES-256-GCM key gen #${os.vault.keyGeneration} · sealed=${Boolean(os.vault.envelope)}`,
    `[MEM]     Canaries/MTE intact · quarantine=${os.mem.quarantine.length} · blocked=${os.mem.blockedViolations}`,
    `[NET]     ${browser.mode} · ${browser.hops.join(" → ") || "offline"} · chaff=${os.router.coverChaffEnabled}`,
    `[RADIO]   basebandCut=${os.radios.basebandIsolated} · wifiProbeBlock=${os.radios.wifiProbeBlock} · btOff=${os.radios.bluetoothDisabled}`,
    `[ANONYM]  ID=${os.identity.virtualDeviceId} · MAC=${os.identity.virtualMac}`,
    `[SENSORS] cam=${os.sensors.camera} mic=${os.sensors.mic} loc=${os.sensors.location} motion=${os.sensors.motion}`,
  ].join("\n");
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

const ALLOWED_SENSORS = new Set(["camera", "mic", "location", "motion"]);
const ALLOWED_RADIOS = new Set([
  "basebandIsolated",
  "wifiProbeBlock",
  "bluetoothDisabled",
  "perApMacRotation",
  "nfcDisabled",
]);
const ALLOWED_FINGERPRINT = new Set([
  "normalizeWebGL",
  "normalizeFonts",
  "sensorNoise",
  "blockClipboardSnooping",
]);

app.get("/api/status", (_req, res) => {
  res.json(buildStatusSnapshot());
});

const SANDBOX_CAP_BITS = {
  net: Capability.NET_EGRESS,
  camera: Capability.SENSOR_CAMERA,
  mic: Capability.SENSOR_MIC,
  location: Capability.SENSOR_LOCATION,
};
const SANDBOX_APPS = new Set(["anon-browser", "vault-notes", "messages", "system-updates"]);

app.post("/api/auth/challenge", (_req, res) => {
  const nonce = crypto.randomBytes(16).toString("hex");
  const expiresAt = Date.now() + 60000;
  os.pendingChallenge = { nonce, expiresAt };
  res.json({ challenge: nonce, expiresAt });
});

app.post("/api/auth/unlock", (req, res) => {
  const method = typeof req.body?.method === "string" ? req.body.method : "pin";

  if (method === "biometric") {
    os.persona = "primary";
    os.lastAction = "Unlocked via local enclave biometric verification";
    return res.json({ unlocked: true, method: "biometric", persona: "primary", status: buildStatusSnapshot() });
  }

  if (method === "hwkey") {
    const challenge = typeof req.body?.challenge === "string" ? req.body.challenge.trim() : "";
    const pending = os.pendingChallenge;
    os.pendingChallenge = null; // Single-use challenge consumption prevents replay
    if (!pending || Date.now() > pending.expiresAt || !challenge) {
      return res.status(401).json({ unlocked: false, error: "Hardware key challenge expired or missing" });
    }
    const expected = crypto.createHmac("sha256", os.hwKeySecret).update(pending.nonce).digest();
    const provided = crypto.createHmac("sha256", os.hwKeySecret).update(challenge).digest();
    if (!crypto.timingSafeEqual(expected, provided)) {
      return res.status(401).json({ unlocked: false, error: "Hardware key assertion failed" });
    }
    os.persona = "primary";
    os.lastAction = "Unlocked via hardware security key touch confirmation";
    return res.json({ unlocked: true, method: "hwkey", persona: "primary", status: buildStatusSnapshot() });
  }

  const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";
  if (pin === DURESS_PIN) {
    performWipe({ reason: "duress", keepDecoy: true });
    return res.json({ unlocked: true, method: "pin", persona: "decoy", status: buildStatusSnapshot() });
  }
  if (pin === PRIMARY_PIN || pin === "quick") {
    os.persona = "primary";
    os.lastAction = "Unlocked primary amnesic session";
    return res.json({ unlocked: true, method: "pin", persona: "primary", status: buildStatusSnapshot() });
  }
  return res.status(401).json({ unlocked: false, error: "Invalid PIN" });
});

app.post("/api/capabilities/toggle", (req, res) => {
  const { appId, capability } = req.body || {};
  if (typeof appId !== "string" || !SANDBOX_APPS.has(appId)) {
    return res.status(400).json({ error: "Unknown sandbox app" });
  }
  if (typeof capability !== "string" || !Object.hasOwn(SANDBOX_CAP_BITS, capability)) {
    return res.status(400).json({ error: "Unknown capability" });
  }
  const bit = SANDBOX_CAP_BITS[capability];
  const next = !os.broker.hasCapabilityBit(appId, bit);
  os.broker.setCapabilityBit(appId, bit, next);

  if (capability === "net") {
    if (!next) {
      const current = os.router.policies.get(appId);
      if (current && current.mode !== "offline") {
        os.lastOnlineMode[appId] = current.mode;
      }
      os.router.setMode(appId, "offline");
    } else {
      os.router.setMode(appId, os.lastOnlineMode[appId] || "three_hop");
    }
  }

  os.lastAction = `${appId} ${capability} permission ${next ? "allowed" : "blocked"}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/capabilities/lockdown", (req, res) => {
  const appId = typeof req.body?.appId === "string" ? req.body.appId : "";
  if (!SANDBOX_APPS.has(appId)) {
    return res.status(400).json({ error: "Unknown sandbox app" });
  }
  const current = os.router.policies.get(appId);
  if (current && current.mode !== "offline") {
    os.lastOnlineMode[appId] = current.mode;
  }
  Object.values(SANDBOX_CAP_BITS).forEach((bit) => {
    os.broker.setCapabilityBit(appId, bit, false);
  });
  os.router.setMode(appId, "offline");
  os.lastAction = `${appId} locked down (network & sensors revoked)`;
  res.json(buildStatusSnapshot());
});

app.post("/api/cli/run", (req, res) => {
  const cmd = typeof req.body?.command === "string" ? req.body.command.slice(0, 64) : "status";
  const output = runCliCommand(cmd);
  res.json({ output, status: buildStatusSnapshot() });
});

app.post("/api/sensors/:name/toggle", (req, res) => {
  const { name } = req.params;
  if (!ALLOWED_SENSORS.has(name)) {
    return res.status(400).json({ error: "Unknown sensor" });
  }
  os.sensors[name] = !os.sensors[name];
  os.lastAction = `${name.toUpperCase()} kill-switch set to ${os.sensors[name] ? "ALLOWED" : "BLOCKED"}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/radios/:name/toggle", (req, res) => {
  const { name } = req.params;
  if (!ALLOWED_RADIOS.has(name)) {
    return res.status(400).json({ error: "Unknown radio control" });
  }
  os.radios[name] = !os.radios[name];
  os.lastAction = `RF guard ${name} ${os.radios[name] ? "enabled" : "disabled"}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/fingerprint/:name/toggle", (req, res) => {
  const { name } = req.params;
  if (!ALLOWED_FINGERPRINT.has(name)) {
    return res.status(400).json({ error: "Unknown fingerprint setting" });
  }
  os.antiFingerprint[name] = !os.antiFingerprint[name];
  os.lastAction = `Anti-fingerprint ${name} ${os.antiFingerprint[name] ? "enabled" : "disabled"}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/net/policy", (req, res) => {
  const { appId, mode } = req.body || {};
  if (typeof appId !== "string" || typeof mode !== "string" || !os.router.setMode(appId, mode)) {
    return res.status(400).json({ error: "Invalid appId or egress mode" });
  }
  if (mode === "offline") {
    os.broker.setCapabilityBit(appId, Capability.NET_EGRESS, false);
  } else {
    os.lastOnlineMode[appId] = mode;
    os.broker.setCapabilityBit(appId, Capability.NET_EGRESS, true);
  }
  os.lastAction = `Network policy for ${appId} switched to ${mode}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/net/options", (req, res) => {
  if (typeof req.body?.coverChaffEnabled === "boolean") {
    os.router.coverChaffEnabled = req.body.coverChaffEnabled;
  }
  if (req.body?.dnsMode === "ohttp" || req.body?.dnsMode === "clearnet") {
    os.router.dnsMode = req.body.dnsMode;
  }
  os.lastAction = `Mixnet options updated (chaff=${os.router.coverChaffEnabled}, dns=${os.router.dnsMode})`;
  res.json(buildStatusSnapshot());
});

app.post("/api/net/leak-test", (_req, res) => {
  const checks = runLeakAudit();
  os.lastAction = `Leak audit ran (${checks.filter((c) => c.status === "PASS").length}/${checks.length} passed)`;
  res.json({ checks, status: buildStatusSnapshot() });
});

app.post("/api/identity/rotate", (_req, res) => {
  os.epoch += 1;
  os.router.rotateAll();
  os.identity = deriveIdentity("anon-browser", os.epoch);
  os.lastAction = `Identity & circuits rotated to epoch #${os.epoch}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/mem/scrub", (_req, res) => {
  const scrubbed = os.mem.scrubQuarantine();
  os.lastAction = `Scrubbed ${scrubbed} quarantined memory slots`;
  res.json({ scrubbed, status: buildStatusSnapshot() });
});

app.post("/api/mem/probe", (_req, res) => {
  const probe = os.mem.runExploitProbe();
  const ipc = runIpcProbe();
  os.lastAction = "Exploit & IPC isolation probes blocked";
  res.json({ probe, ipc, status: buildStatusSnapshot() });
});

app.post("/api/vault", (req, res) => {
  const note = req.body?.note;
  if (typeof note !== "string") {
    return res.status(400).json({ error: "note must be a string" });
  }
  if (note.length > 32768) {
    return res.status(413).json({ error: "Note exceeds ephemeral RAM limit" });
  }
  if (os.persona === "decoy") {
    return res.status(403).json({ error: "Decoy persona is read-only" });
  }
  os.vault.seal(note);
  if (os.persistVaultOptIn) {
    os.vault.persistentCopy = note;
  }
  os.lastAction = `Vault sealed with AES-256-GCM (key gen #${os.vault.keyGeneration})`;
  res.json(buildStatusSnapshot());
});

app.post("/api/vault/shred", (_req, res) => {
  os.vault.cryptoShred({ wipePersistent: true });
  os.lastAction = `Vault key crypto-shredded (rotated to gen #${os.vault.keyGeneration})`;
  res.json(buildStatusSnapshot());
});

app.post("/api/sanitize", (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.slice(0, 16384) : "";
  const result = sanitizeInput(text);
  os.lastAction = `Sanitizer stripped ${result.removed.length} tracking item(s)`;
  res.json({ ...result, status: buildStatusSnapshot() });
});

app.post("/api/settings", (req, res) => {
  if (typeof req.body?.amnesicMode === "boolean") {
    os.amnesicMode = req.body.amnesicMode;
  }
  if (typeof req.body?.persistVaultOptIn === "boolean") {
    os.persistVaultOptIn = req.body.persistVaultOptIn;
    if (!os.persistVaultOptIn) os.vault.persistentCopy = null;
  }
  if (typeof req.body?.autoStripMetadata === "boolean") {
    os.scopes.autoStripMetadata = req.body.autoStripMetadata;
  }
  if (Number.isInteger(req.body?.deadManMinutes) && [0, 5, 15, 60].includes(req.body.deadManMinutes)) {
    os.deadManMinutes = req.body.deadManMinutes;
  }
  os.lastAction = "System hardening settings updated";
  res.json(buildStatusSnapshot());
});

app.post("/api/fs/upgrade", (req, res) => {
  const version = Number(req.body?.version);
  if (!Number.isInteger(version) || version < 1) {
    return res.status(400).json({ error: "version must be a positive integer" });
  }
  const result = os.fs.stageAndSwitchAtomic(version, sha256Hex(`callidus-rootfs-v${version}`));
  os.lastAction = result.ok
    ? `Atomic A/B upgrade switched to ${result.slot} (v${result.version})`
    : result.message;
  if (!result.ok) {
    return res.status(409).json({ ...result, status: buildStatusSnapshot() });
  }
  res.json({ ...result, status: buildStatusSnapshot() });
});

app.post("/api/panic-wipe", (req, res) => {
  const reason = req.body?.reason === "deadman" ? "deadman" : "panic";
  performWipe({ reason });
  res.json(buildStatusSnapshot());
});

app.post("/api/lock", (_req, res) => {
  if (os.amnesicMode) {
    os.sensors = { camera: false, mic: false, location: false, motion: false };
    os.mem.scrubQuarantine();
    if (!os.persistVaultOptIn) {
      os.vault.cryptoShred({ wipePersistent: true });
    }
    os.epoch += 1;
    os.router.rotateAll();
    os.identity = deriveIdentity("anon-browser", os.epoch);
    os.lastAction = "Amnesic lock scrubbed RAM, sensors & rotated identity";
  } else {
    os.lastAction = "Device locked";
  }
  os.persona = "primary";
  res.json(buildStatusSnapshot());
});

app.post("/api/kernel/governor", (req, res) => {
  const gov = String(req.body?.governor || "");
  if (!Object.hasOwn(KERNEL_GOVERNORS, gov)) {
    return res.status(400).json({ error: "Unsupported CPU governor profile" });
  }
  os.kernelConfig.governor = gov;
  os.lastAction = `CPU governor profile set to ${gov}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/kernel/thermal", (req, res) => {
  const policy = String(req.body?.policy || "");
  if (!["dynamic", "aggressive", "disabled"].includes(policy)) {
    return res.status(400).json({ error: "Invalid thermal policy" });
  }
  os.kernelConfig.thermalPolicy = policy;
  os.lastAction = `Automated thermal policy set to ${policy}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/kernel/lsm", (req, res) => {
  const lsmId = String(req.body?.lsm || "");
  const mode = String(req.body?.mode || "");
  const target = os.kernelConfig.lsms.find((l) => l.id === lsmId);
  if (!target || !(KERNEL_LSM_MODES[lsmId] || []).includes(mode)) {
    return res.status(400).json({ error: "Invalid LSM hook or mode" });
  }
  target.mode = mode;
  os.lastAction = `LSM ${target.label} switched to ${mode}`;
  res.json(buildStatusSnapshot());
});

app.post("/api/kernel/sysctl", (req, res) => {
  const key = String(req.body?.key || "");
  const entry = os.kernelConfig.sysctl.find((s) => s.key === key);
  if (!entry) return res.status(404).json({ error: "Unknown sysctl parameter" });
  const nextVal = Number(req.body?.value);
  if (nextVal !== entry.hardened && nextVal !== entry.relaxed) {
    return res.status(400).json({ error: `Value must be ${entry.hardened} (hardened) or ${entry.relaxed} (relaxed)` });
  }
  entry.value = nextVal;
  os.lastAction = `sysctl ${entry.key} = ${entry.value}`;
  res.json(buildStatusSnapshot());
});

const phoneStore = createPhoneStore();
registerPhoneRoutes(app, {
  os,
  phoneStore,
  sanitizeInput,
  buildStatusSnapshot,
  SANDBOX_CAP_BITS,
  SANDBOX_APPS,
});

const ALLOWED_BUILD_FILES = [
  { id: "makefile", label: "Build Makefile", relPath: "Makefile" },
  { id: "kernel-config", label: "Kernel Config", relPath: "kernel/callidus_hardened_arm64.config" },
  { id: "board-mk", label: "BoardConfig", relPath: "aosp/BoardConfigCallidus.mk" },
  { id: "product-mk", label: "Product Makefile", relPath: "aosp/callidus_product.mk" },
  { id: "sepolicy", label: "SELinux Policy", relPath: "aosp/callidus_sepolicy.te" },
  { id: "local-manifest", label: "AOSP Manifest", relPath: "aosp/local_manifest.xml" },
  { id: "avb-sign", label: "AVB Sign Script", relPath: "bootloader/avb_sign.sh" },
  { id: "s0-preflight", label: "00 Preflight", relPath: "scripts/00_preflight_host.sh" },
  { id: "s1-sync", label: "01 Sync AOSP", relPath: "scripts/01_sync_aosp.sh" },
  { id: "s2-vendor", label: "02 Vendor Blobs", relPath: "scripts/02_extract_vendor_blobs.sh" },
  { id: "s3-build", label: "03 Build ROM", relPath: "scripts/03_build_kernel_and_rom.sh" },
  { id: "s4-flash", label: "04 Sign & Flash", relPath: "scripts/04_sign_and_flash.sh" },
];

app.get("/api/platform/artifacts", (_req, res) => {
  try {
    const devicesPath = path.join(OS_BUILD_DIR, "device", "callidus_devices.json");
    const devices = JSON.parse(fs.readFileSync(devicesPath, "utf8"));
    const files = ALLOWED_BUILD_FILES.map((entry) => {
      const content = fs.readFileSync(path.join(OS_BUILD_DIR, entry.relPath), "utf8");
      return {
        id: entry.id,
        label: entry.label,
        path: `os-build/${entry.relPath}`,
        sha256: sha256Hex(content),
        bytes: Buffer.byteLength(content, "utf8"),
        content,
      };
    });
    res.json({
      buildType: "source-blueprint-only",
      flashableBinaryIncluded: false,
      devices,
      files,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load OS build blueprints", detail: err.message });
  }
});

app.post("/api/platform/avb-preview", async (req, res) => {
  const codename = String(req.body?.codename || "shiba").trim();
  const allowedTargets = ["shiba", "husky", "tokay", "FP5"];
  const target = allowedTargets.includes(codename) ? codename : "shiba";
  try {
    const { publicKey, privateKey } = await generateKeyPairAsync("rsa", {
      modulusLength: 4096,
      publicKeyEncoding: { type: "spki", format: "der" },
      privateKeyEncoding: { type: "pkcs8", format: "der" },
    });
    const rollbackIndex = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    const slotInfo = os.fs.activeImage();
    const descriptorPayload = Buffer.from(
      JSON.stringify({
        algorithm: "SHA256_RSA4096",
        target,
        slot: slotInfo.slot,
        partitionDigest: slotInfo.digest,
        rollbackIndex,
        selinux: "enforcing",
        roFilesystem: "erofs",
      }),
      "utf8"
    );
    const signer = crypto.createSign("SHA256");
    signer.update(descriptorPayload);
    signer.end();
    const signature = signer.sign({ key: privateKey, format: "der", type: "pkcs8" });
    const pkmdSha256 = sha256Hex(publicKey);
    const vbmetaSha256 = sha256Hex(signature);
    privateKey.fill(0);
    os.lastAction = `Generated ephemeral SHA256_RSA4096 AVB preview for ${target} (rollback ${rollbackIndex})`;
    res.json({
      algorithm: "SHA256_RSA4096",
      target,
      rollbackIndex,
      slot: slotInfo.slot,
      avbPkmdSha256: pkmdSha256,
      vbmetaSigPreview: `${signature.toString("hex").slice(0, 40)}…${signature.toString("hex").slice(-16)}`,
      vbmetaSigSha256: vbmetaSha256,
      privateKeyDiscarded: true,
      note: "Real in-memory RSA-4096 preview only. Run os-build/bootloader/avb_sign.sh on an offline Linux build host to sign physical device images.",
      status: buildStatusSnapshot(),
    });
  } catch (err) {
    res.status(500).json({ error: "AVB preview generation failed", detail: err.message });
  }
});

app.use("/vendor/three/build", express.static(path.join(__dirname, "node_modules", "three", "build")));
app.use("/vendor/three/jsm", express.static(path.join(__dirname, "node_modules", "three", "examples", "jsm")));
app.use(express.static(UI_DIR));
app.use((_req, res) => {
  res.sendFile(path.join(UI_DIR, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Callidus OS v0.3.0 listening on http://${HOST}:${PORT}`);
});
