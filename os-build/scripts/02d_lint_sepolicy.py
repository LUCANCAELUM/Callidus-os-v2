#!/usr/bin/env python3
"""
Callidus OS — SELinux Policy Lint & Security Audit Verifier (02d_lint_sepolicy.py)

Validates:
  - callidus_sepolicy.te syntax, type declarations & init_daemon_domain() pairing
  - No permissive domains or wildcard allow rules in enforcing policy
  - Mandatory neverallow isolation guardrails for untrusted_app_all
  - Zero-network & zero-sensor isolation for callidus_vault_daemon
  - Cross-consistency across callidus_sepolicy.te, file_contexts, and init.callidus.rc

Supports:
  --self-test           Run checks on real policy + negative fault-injection tests
  --report <path.json>  Write structured JSON report
  --json                Print JSON report to stdout
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path
from typing import Dict, List, Set, Tuple

OS_BUILD_DIR = Path(__file__).resolve().parent.parent
DEFAULT_TE = OS_BUILD_DIR / "aosp" / "callidus_sepolicy.te"
DEFAULT_FC = OS_BUILD_DIR / "aosp" / "file_contexts"
DEFAULT_RC = OS_BUILD_DIR / "aosp" / "init.callidus.rc"

REQUIRED_UNTRUSTED_NEVERALLOW = ("audio_device", "camera_device", "gps_device", "radio_device")
VAULT_NET_TOKENS = ("tcp_socket", "udp_socket", "rawip_socket", "netlink_socket", "port_type")


def strip_comments(text: str) -> List[Tuple[int, str]]:
    out: List[Tuple[int, str]] = []
    for idx, raw in enumerate(text.splitlines(), start=1):
        line = raw.split("#", 1)[0].strip()
        if line:
            out.append((idx, line))
    return out


def audit_policy(te_text: str, fc_text: str, rc_text: str) -> Dict:
    started = time.time()
    checks: List[Dict] = []

    def push(name: str, category: str, passed: bool, detail: str) -> None:
        checks.append({
            "name": name,
            "category": category,
            "passed": bool(passed),
            "detail": detail,
        })

    te_lines = strip_comments(te_text)
    fc_lines = strip_comments(fc_text)
    rc_lines = strip_comments(rc_text)

    # 1. Parse type declarations
    declared_types: Dict[str, Set[str]] = {}
    duplicate_types: List[str] = []
    for lineno, line in te_lines:
        m = re.match(r"^type\s+([a-zA-Z0-9_]+)\s*(?:,\s*([^;]+))?;", line)
        if m:
            tname = m.group(1)
            attrs = {a.strip() for a in (m.group(2) or "").split(",") if a.strip()}
            if tname in declared_types:
                duplicate_types.append(f"{tname} (line {lineno})")
            declared_types[tname] = attrs

    push(
        "sepolicy_unique_types",
        "syntax",
        len(declared_types) >= 6 and not duplicate_types,
        f"{len(declared_types)} types declared; duplicates={duplicate_types or 'none'}",
    )

    # 2. Check init_daemon_domain() declarations pair with domain & _exec types
    daemon_domains: List[str] = []
    missing_domain_pairs: List[str] = []
    for _lineno, line in te_lines:
        m = re.match(r"^init_daemon_domain\(\s*([a-zA-Z0-9_]+)\s*\)", line)
        if m:
            dom = m.group(1)
            daemon_domains.append(dom)
            exec_t = f"{dom}_exec"
            if dom not in declared_types or "domain" not in declared_types[dom]:
                missing_domain_pairs.append(f"{dom} missing domain attr")
            if exec_t not in declared_types or not {"exec_type", "file_type"}.issubset(declared_types[exec_t]):
                missing_domain_pairs.append(f"{exec_t} missing exec_type/file_type")

    push(
        "init_daemon_domain_pairing",
        "domains",
        len(daemon_domains) >= 3 and not missing_domain_pairs,
        f"{len(daemon_domains)} daemon domains checked; issues={missing_domain_pairs or 'none'}",
    )

    # 3. Forbid permissive domains in enforcing release policy
    permissive_hits = [
        f"line {lineno}: {line}"
        for lineno, line in te_lines
        if re.match(r"^permissive\s+", line)
    ]
    push(
        "no_permissive_domains",
        "hardening",
        not permissive_hits,
        "none found" if not permissive_hits else "; ".join(permissive_hits),
    )

    # 4. Forbid broad wildcard allow rules or unconfined transitions
    broad_allows = []
    for lineno, line in te_lines:
        if re.match(r"^allow\s+", line):
            if re.search(r"\b(\*:\*|\bself:\*|\bunconfined\b|\bkernel\b.*\*)", line):
                broad_allows.append(f"line {lineno}: {line}")
            if re.search(r"allow\s+\S+\s+\S+:\S+\s+\*\s*;", line):
                broad_allows.append(f"line {lineno}: {line}")
    push(
        "no_wildcard_allow_rules",
        "hardening",
        not broad_allows,
        "none found" if not broad_allows else "; ".join(broad_allows),
    )

    # 5. Balanced braces & trailing semicolons on allow/neverallow/type statements
    syntax_errors = []
    for lineno, line in te_lines:
        if re.match(r"^(allow|neverallow|dontaudit|type|typeattribute)\b", line) and not line.endswith(";"):
            syntax_errors.append(f"line {lineno} missing ';': {line}")
        if line.count("{") != line.count("}"):
            syntax_errors.append(f"line {lineno} unbalanced braces: {line}")
    push(
        "sepolicy_statement_syntax",
        "syntax",
        not syntax_errors,
        "all statements valid" if not syntax_errors else "; ".join(syntax_errors),
    )

    # 6. Mandatory untrusted_app_all neverallow rules for raw sensor/radio chr_file
    missing_untrusted = []
    for dev in REQUIRED_UNTRUSTED_NEVERALLOW:
        pattern = rf"^neverallow\s+untrusted_app_all\s+{re.escape(dev)}:chr_file\s+"
        if not any(re.search(pattern, line) for _, line in te_lines):
            missing_untrusted.append(dev)
    push(
        "untrusted_app_sensor_neverallow",
        "isolation",
        not missing_untrusted,
        "all 4 raw devices blocked" if not missing_untrusted else f"missing neverallow: {missing_untrusted}",
    )

    # 7. Vault daemon must stay zero-network & zero-sensor
    vault_net_allows = [
        f"line {lineno}: {line}"
        for lineno, line in te_lines
        if re.match(r"^allow\s+callidus_vault_daemon\b", line)
        and any(tok in line for tok in VAULT_NET_TOKENS)
    ]
    vault_net_neverallow = any(
        re.match(r"^neverallow\s+callidus_vault_daemon\s+port_type:tcp_socket\s+name_connect\s*;", line)
        for _, line in te_lines
    )
    vault_sensor_neverallow = any(
        re.match(r"^neverallow\s+callidus_vault_daemon\s+\{[^}]*camera_device[^}]*audio_device[^}]*gps_device[^}]*\}:chr_file", line)
        for _, line in te_lines
    )
    push(
        "vault_zero_network",
        "isolation",
        vault_net_neverallow and not vault_net_allows,
        f"neverallow={vault_net_neverallow}, illegal_allows={vault_net_allows or 'none'}",
    )
    push(
        "vault_zero_sensors",
        "isolation",
        vault_sensor_neverallow,
        "camera/audio/gps chr_file blocked" if vault_sensor_neverallow else "missing vault sensor neverallow",
    )

    # 8. file_contexts validation & pairing with _exec types
    fc_entries: Dict[str, str] = {}
    bad_fc_lines: List[str] = []
    for lineno, line in fc_lines:
        m = re.match(r"^(/\S+)\s+u:object_r:([a-zA-Z0-9_]+):s0$", line)
        if not m:
            bad_fc_lines.append(f"line {lineno}: {line}")
            continue
        fc_entries[m.group(1)] = m.group(2)

    push(
        "file_contexts_format",
        "contexts",
        len(fc_entries) >= 3 and not bad_fc_lines,
        f"{len(fc_entries)} entries valid; malformed={bad_fc_lines or 'none'}",
    )

    fc_types = set(fc_entries.values())
    missing_fc_for_exec = sorted(
        t for t in declared_types if t.endswith("_exec") and t not in fc_types
    )
    unknown_fc_types = sorted(t for t in fc_types if t not in declared_types)
    push(
        "file_contexts_type_pairing",
        "contexts",
        not missing_fc_for_exec and not unknown_fc_types,
        "all _exec types labeled & declared"
        if not missing_fc_for_exec and not unknown_fc_types
        else f"unlabeled={missing_fc_for_exec}, undeclared={unknown_fc_types}",
    )

    # 9. Cross-check init.callidus.rc services against file_contexts & SELinux domains
    rc_services: List[Tuple[str, str]] = []
    for _lineno, line in rc_lines:
        m = re.match(r"^service\s+([a-zA-Z0-9_]+)\s+(/system/bin/\S+)", line)
        if m:
            rc_services.append((m.group(1), m.group(2)))

    unlabeled_services: List[str] = []
    for svc_name, bin_path in rc_services:
        exec_t = fc_entries.get(bin_path)
        if not exec_t:
            unlabeled_services.append(f"{svc_name} ({bin_path}) missing file_contexts")
        elif exec_t.removesuffix("_exec") not in daemon_domains:
            unlabeled_services.append(f"{svc_name} label {exec_t} lacks init_daemon_domain")

    push(
        "init_rc_service_labeling",
        "contexts",
        len(rc_services) >= 3 and not unlabeled_services,
        f"{len(rc_services)} init services verified; issues={unlabeled_services or 'none'}",
    )

    # 10. Verify post-fs-data vault dir permissions are strictly 0700
    loose_vault_dirs = [
        f"line {lineno}: {line}"
        for lineno, line in rc_lines
        if re.match(r"^mkdir\s+/data/callidus\b", line) and " 0700 " not in line
    ]
    push(
        "vault_dir_permissions_0700",
        "hardening",
        not loose_vault_dirs,
        "all /data/callidus dirs are 0700" if not loose_vault_dirs else "; ".join(loose_vault_dirs),
    )

    failed = sum(1 for c in checks if not c["passed"])
    categories: Dict[str, Dict[str, int]] = {}
    for c in checks:
        cat = categories.setdefault(c["category"], {"passed": 0, "failed": 0})
        cat["passed" if c["passed"] else "failed"] += 1

    return {
        "schema": "callidus-sepolicy-lint-v1",
        "passed": failed == 0,
        "totalChecks": len(checks),
        "failedChecks": failed,
        "durationMs": round((time.time() - started) * 1000, 1),
        "summary": {
            "declaredTypes": len(declared_types),
            "daemonDomains": len(daemon_domains),
            "fileContextEntries": len(fc_entries),
            "initServices": len(rc_services),
        },
        "categories": categories,
        "checks": checks,
    }


def run_negative_self_tests(te_text: str, fc_text: str, rc_text: str) -> List[Dict]:
    tests = []

    def expect_caught(name: str, check_name: str, mod_te: str, mod_fc: str = fc_text, mod_rc: str = rc_text) -> None:
        res = audit_policy(mod_te, mod_fc, mod_rc)
        target = next((c for c in res["checks"] if c["name"] == check_name), None)
        caught = target is not None and not target["passed"]
        tests.append({"name": name, "caught": caught, "expectedFailedCheck": check_name})

    expect_caught(
        "catch_permissive_domain",
        "no_permissive_domains",
        te_text + "\npermissive callidus_mixnet_daemon;\n",
    )
    expect_caught(
        "catch_vault_network_allow",
        "vault_zero_network",
        te_text + "\nallow callidus_vault_daemon port_type:tcp_socket name_connect;\n",
    )
    expect_caught(
        "catch_wildcard_allow",
        "no_wildcard_allow_rules",
        te_text + "\nallow callidus_sanitizer_service self:file *;\n",
    )
    expect_caught(
        "catch_missing_fc_label",
        "file_contexts_type_pairing",
        te_text,
        "\n".join(l for l in fc_text.splitlines() if "callidus_vault_daemon" not in l),
    )
    expect_caught(
        "catch_loose_vault_dir",
        "vault_dir_permissions_0700",
        te_text,
        fc_text,
        rc_text.replace("mkdir /data/callidus/vaults/work 0700", "mkdir /data/callidus/vaults/work 0775"),
    )
    return tests


def main() -> int:
    parser = argparse.ArgumentParser(description="Lint & audit Callidus OS SELinux policies")
    parser.add_argument("--te", type=Path, default=DEFAULT_TE)
    parser.add_argument("--fc", type=Path, default=DEFAULT_FC)
    parser.add_argument("--rc", type=Path, default=DEFAULT_RC)
    parser.add_argument("--self-test", action="store_true", help="Include negative fault-injection tests")
    parser.add_argument("--report", type=Path, default=None, help="Write JSON report to path")
    parser.add_argument("--json", action="store_true", help="Print JSON report to stdout")
    args = parser.parse_args()

    te_text = args.te.read_text(encoding="utf-8")
    fc_text = args.fc.read_text(encoding="utf-8")
    rc_text = args.rc.read_text(encoding="utf-8")

    report = audit_policy(te_text, fc_text, rc_text)
    if args.self_test:
        neg = run_negative_self_tests(te_text, fc_text, rc_text)
        report["negativeSelfTests"] = neg
        neg_failed = sum(1 for t in neg if not t["caught"])
        report["failedChecks"] += neg_failed
        report["passed"] = report["passed"] and neg_failed == 0

    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        status = "PASS" if report["passed"] else "FAIL"
        print(f"[sepolicy-lint] {status} — {report['totalChecks'] - sum(1 for c in report['checks'] if not c['passed'])}/{report['totalChecks']} checks passed ({report['durationMs']}ms)")
        for c in report["checks"]:
            mark = "OK" if c["passed"] else "FAIL"
            print(f"  [{mark}] {c['name']} ({c['category']}): {c['detail']}")
        if "negativeSelfTests" in report:
            caught = sum(1 for t in report["negativeSelfTests"] if t["caught"])
            print(f"  [FAULT-INJECTION] {caught}/{len(report['negativeSelfTests'])} synthetic violations caught")

    return 0 if report["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
