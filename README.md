# Callidus OS `v0.2.0`

> **C**ryptographic **A**nonymity, **L**east-Privilege, **L**ayer-Isolated, **I**mmutable, **D**eterministic, **U**nlinkable **S**andbox

Callidus OS is a privacy-first, Rust-native operating system architecture with a **modern, user-friendly interactive shell UI (`ui/`)** and **zero-dependency core system crates (`crates/`)**.

> **Honest Scope:** This repository delivers a **complete architectural prototype, runnable Rust system workspace, and interactive web-based mobile OS shell** (`v0.2.0`). It is **not** a bare-metal flashable ARM64 ROM image for physical phones yet—building a production mobile OS comparable to GrapheneOS requires years of kernel/bootloader bring-up, proprietary SoC driver work, verified hardware attestation, and independent security audits.

---

## What CALLIDUS Stands For

| Letter | Term | Role in Callidus OS |
| :---: | :--- | :--- |
| **C** | **Cryptographic** | Verified boot chain attestation and anti-rollback enforcement |
| **A** | **Anonymity** | Per-sandbox synthetic identifiers and virtual MAC rotation |
| **L** | **Least-Privilege** | Capability-token IPC with zero ambient authority |
| **L** | **Layer-Isolated** | Strict domain boundaries separating kernel, crypto vault, storage, network broker, and user apps |
| **I** | **Immutable** | Read-only, content-addressed A/B system partitions with atomic rollback |
| **D** | **Deterministic** | Reproducible builds and zero-on-free memory hygiene |
| **U** | **Unlinkable** | Deny-by-default egress with mandatory multi-hop routing and circuit rotation |
| **S** | **Sandbox** | Disposable app containers with default-off sensor kill-switches and lock-and-wipe |

---

## What's New in `v0.2.0`
- **Modern Interactive OS Shell (`ui/`)**: Glassmorphic, touch-friendly mobile UI with:
  - Lock Screen with quick unlock & **Emergency Panic Wipe**
  - Dynamic Status Bar (time, battery, active 3-hop route indicator, hardware sensor dots)
  - Home Screen with modern icon grid & dock
  - **Privacy Command Center** (live Camera / Mic / Location / Motion kill-switches, zero-on-free memory scrubber trigger, virtual identity rotator)
  - Built-in apps: **Anon Browser**, **Vault Notes** (encrypted-in-memory), **Net Router** (per-app multi-hop policy manager), **System Terminal** (`callidus-ctl`), and **Settings** (theme toggle, A/B update status)
- **Immutable Filesystem Crate (`crates/callidus-fs/`)**: Content-addressed read-only partitions with atomic A/B slot switching and rollback protection.
- **Full Documentation Suite**: `docs/ARCHITECTURE.md`, `docs/THREAT_MODEL.md`, `docs/UI_DESIGN.md`, and `docs/CONTRIBUTING.md`.
- **Developer Tooling**: `Makefile`, GitHub Actions CI for both Rust and UI checks.

---

## Repository Structure

```text
callidus-os-v2/
├── .github/workflows/ci.yml   # CI: fmt, clippy, build, test, UI check
├── docs/
│   ├── ARCHITECTURE.md        # System design & 8 CALLIDUS pillars
│   ├── THREAT_MODEL.md        # Adversary model & mitigations
│   ├── UI_DESIGN.md           # Modern shell UX guidelines
│   └── CONTRIBUTING.md        # Contributor guide
├── crates/
│   ├── callidus-kernel/       # Capability tokens & layer-isolation IPC broker
│   ├── callidus-mem/          # Hardened allocator (canaries, zero-on-free, quarantine)
│   ├── callidus-net/          # Unlinkable multi-hop egress router
│   ├── callidus-crypto/       # Verified boot chain & anti-rollback model
│   ├── callidus-sandbox/      # Ephemeral sandboxes, sensor kill-switches, ID rotation
│   ├── callidus-fs/           # Immutable A/B content-addressed filesystem model
│   └── callidus-cli/          # Runnable `callidus-ctl` simulation CLI
├── ui/
│   ├── index.html             # Callidus OS interactive mobile shell
│   ├── styles.css             # Modern glassmorphic design system
│   └── app.js                 # Interactive apps, privacy dashboard & terminal
├── Cargo.toml
├── Makefile
├── LICENSE
└── README.md
```

---

## Quick Start

### 1. Run the Rust Core & Tests
```bash
cargo test --workspace
cargo run -p callidus-cli
```

### 2. Launch the Modern Callidus OS UI Shell
Open `ui/index.html` directly in your browser, or serve it locally:
```bash
make ui
# Then visit http://localhost:8080
```

### 3. Push to GitHub
```bash
unzip callidus-os-v2.zip
cd callidus-os-v2
git init
git add .
git commit -m "Callidus OS v0.2.0: complete prototype with Rust core and modern OS shell UI"
git branch -M main
git remote add origin https://github.com/<your-username>/callidus-os.git
git push -u origin main
```

## License
Released under the [MIT License](LICENSE).
