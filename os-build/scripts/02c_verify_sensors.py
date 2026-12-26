#!/usr/bin/env python3
"""
Callidus OS — Pre-ROM Automated Hardware Sensor Accuracy Test Suite

Verifies magnetometer, gyroscope, and ambient light sensor telemetry integrity
and physical bounds before running a multi-hour AOSP 15 ROM compilation.

Modes:
  --self-test            Verify golden multi-mode vectors + negative fault injection
  --url <endpoint>       Verify a live Callidus telemetry API (e.g. http://127.0.0.1:3000/api/sensors/telemetry)
  --input <json-file>    Verify a captured telemetry JSON snapshot
  --report <json-file>   Write machine-readable JSON verification report
"""
import argparse
import json
import math
import sys
import time
import urllib.request
from typing import Any, Dict, List, Tuple


def is_finite_num(v: Any) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def check(name: str, sensor: str, ok: bool, detail: str) -> Dict[str, Any]:
    return {"name": name, "sensor": sensor, "passed": bool(ok), "detail": detail}


def validate_sample(sample: Dict[str, Any], expected_mode: str = "") -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    mode = expected_mode or str(sample.get("mode", "handheld"))

    # --- Magnetometer ---
    mag = sample.get("magnetometer") or {}
    mx, my, mz = mag.get("x"), mag.get("y"), mag.get("z")
    mmag, hdeg = mag.get("magnitude"), mag.get("headingDeg")
    interf = mag.get("interference")

    mag_nums_ok = all(is_finite_num(v) for v in (mx, my, mz, mmag, hdeg))
    results.append(check(
        "mag_finite",
        "magnetometer",
        mag_nums_ok,
        f"x={mx}, y={my}, z={mz}, |B|={mmag} µT, h={hdeg}°",
    ))
    if mag_nums_ok:
        computed_mag = math.sqrt(mx * mx + my * my + mz * mz)
        norm_err = abs(computed_mag - mmag)
        results.append(check(
            "mag_vector_norm",
            "magnetometer",
            norm_err <= 0.35,
            f"reported={mmag:.1f} µT vs sqrt(x²+y²+z²)={computed_mag:.2f} µT (err={norm_err:.2f})",
        ))
        results.append(check(
            "mag_heading_range",
            "magnetometer",
            0 <= hdeg < 360,
            f"headingDeg={hdeg}° (expected 0..359)",
        ))
        if mode in ("stationary", "handheld"):
            results.append(check(
                "mag_earth_field",
                "magnetometer",
                25.0 <= mmag <= 68.0 and interf is False,
                f"Earth field={mmag:.1f} µT (expected 25..68 µT), interference={interf}",
            ))
        elif mode == "magnet_near":
            results.append(check(
                "mag_interference_detect",
                "magnetometer",
                mmag > 78.0 and interf is True,
                f"Spike={mmag:.1f} µT (expected >78 µT), interference={interf}",
            ))

    # --- Gyroscope ---
    gyro = sample.get("gyroscope") or {}
    cal = sample.get("calibration") or {}
    gx, gy, gz = gyro.get("x"), gyro.get("y"), gyro.get("z")
    pitch, roll = gyro.get("pitchDeg"), gyro.get("rollDeg")
    bias = cal.get("gyroBiasMs", 0.012)
    gated = bool(gyro.get("gated", False))

    gyro_nums_ok = all(is_finite_num(v) for v in (gx, gy, gz, pitch, roll, bias))
    results.append(check(
        "gyro_finite",
        "gyroscope",
        gyro_nums_ok,
        f"gx={gx}, gy={gy}, gz={gz} rad/s, pitch={pitch}°, roll={roll}°",
    ))
    if gyro_nums_ok:
        results.append(check(
            "gyro_bias_tolerance",
            "gyroscope",
            0.0 <= bias <= 0.05,
            f"gyroBiasMs={bias:.4f} rad/s (max 0.05)",
        ))
        if gated:
            results.append(check(
                "gyro_privacy_gate",
                "gyroscope",
                gx == 0 and gy == 0 and gz == 0,
                f"Motion cut-off enforced: ({gx}, {gy}, {gz})",
            ))
        else:
            max_rate = max(abs(gx), abs(gy), abs(gz))
            if mode == "stationary":
                results.append(check(
                    "gyro_idle_drift",
                    "gyroscope",
                    max_rate <= 0.08,
                    f"max |ω|={max_rate:.3f} rad/s (expected <=0.08)",
                ))
            else:
                results.append(check(
                    "gyro_dynamic_range",
                    "gyroscope",
                    max_rate <= 4.0 and abs(pitch) <= 90 and abs(roll) <= 90,
                    f"max |ω|={max_rate:.3f} rad/s, pitch={pitch}°, roll={roll}°",
                ))

    # --- Ambient Light ---
    als = sample.get("ambientLight") or {}
    lux = als.get("lux")
    ct = als.get("colorTempK")
    bri = als.get("autoBrightnessPct")
    als_nums_ok = all(is_finite_num(v) for v in (lux, ct, bri))
    results.append(check(
        "als_finite",
        "ambientLight",
        als_nums_ok,
        f"lux={lux}, colorTempK={ct}K, autoBrightness={bri}%",
    ))
    if als_nums_ok:
        results.append(check(
            "als_lux_bounds",
            "ambientLight",
            1 <= lux <= 10000,
            f"lux={lux} (expected 1..10000)",
        ))
        results.append(check(
            "als_brightness_bounds",
            "ambientLight",
            12 <= bri <= 100,
            f"autoBrightnessPct={bri}% (expected 12..100%)",
        ))
        results.append(check(
            "als_color_temp_bounds",
            "ambientLight",
            2200 <= ct <= 7500,
            f"colorTempK={ct}K (expected 2200..7500K)",
        ))

    return results


def build_golden_samples() -> List[Tuple[str, Dict[str, Any]]]:
    return [
        ("stationary", {
            "mode": "stationary",
            "magnetometer": {"x": 18.4, "y": 14.2, "z": -41.6, "magnitude": 47.7, "headingDeg": 38, "interference": False},
            "gyroscope": {"x": 0.008, "y": -0.005, "z": 0.004, "pitchDeg": 0.4, "rollDeg": -0.3, "gated": False},
            "ambientLight": {"lux": 210, "colorTempK": 3800, "autoBrightnessPct": 67},
            "calibration": {"gyroBiasMs": 0.011},
        }),
        ("magnet_near", {
            "mode": "magnet_near",
            "magnetometer": {"x": 96.0, "y": 64.0, "z": -81.0, "magnitude": 140.9, "headingDeg": 122, "interference": True},
            "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0, "pitchDeg": 0.0, "rollDeg": 0.0, "gated": True},
            "ambientLight": {"lux": 125, "colorTempK": 3800, "autoBrightnessPct": 62},
            "calibration": {"gyroBiasMs": 0.012},
        }),
        ("moving", {
            "mode": "moving",
            "magnetometer": {"x": 24.0, "y": 18.5, "z": -41.6, "magnitude": 51.5, "headingDeg": 215, "interference": False},
            "gyroscope": {"x": 0.88, "y": -0.62, "z": 0.45, "pitchDeg": 19.2, "rollDeg": -14.7, "gated": False},
            "ambientLight": {"lux": 2150, "colorTempK": 6200, "autoBrightnessPct": 91},
            "calibration": {"gyroBiasMs": 0.014},
        }),
    ]


def run_negative_fault_tests() -> List[Dict[str, Any]]:
    fault_cases = [
        ("reject_bad_mag_norm", "magnetometer", {
            "mode": "stationary",
            "magnetometer": {"x": 18.0, "y": 14.0, "z": -41.0, "magnitude": 99.0, "headingDeg": 38, "interference": False},
            "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0, "pitchDeg": 0.0, "rollDeg": 0.0, "gated": True},
            "ambientLight": {"lux": 200, "colorTempK": 3800, "autoBrightnessPct": 67},
            "calibration": {"gyroBiasMs": 0.01},
        }),
        ("reject_high_gyro_bias", "gyroscope", {
            "mode": "stationary",
            "magnetometer": {"x": 18.4, "y": 14.2, "z": -41.6, "magnitude": 47.7, "headingDeg": 38, "interference": False},
            "gyroscope": {"x": 0.01, "y": 0.01, "z": 0.01, "pitchDeg": 0.5, "rollDeg": 0.5, "gated": False},
            "ambientLight": {"lux": 200, "colorTempK": 3800, "autoBrightnessPct": 67},
            "calibration": {"gyroBiasMs": 0.25},
        }),
        ("reject_negative_lux", "ambientLight", {
            "mode": "stationary",
            "magnetometer": {"x": 18.4, "y": 14.2, "z": -41.6, "magnitude": 47.7, "headingDeg": 38, "interference": False},
            "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0, "pitchDeg": 0.0, "rollDeg": 0.0, "gated": True},
            "ambientLight": {"lux": -10, "colorTempK": 3800, "autoBrightnessPct": 50},
            "calibration": {"gyroBiasMs": 0.01},
        }),
    ]
    out: List[Dict[str, Any]] = []
    for name, sensor, bad in fault_cases:
        res = validate_sample(bad, "stationary")
        caught = any(not c["passed"] for c in res if c["sensor"] == sensor)
        out.append(check(name, sensor, caught, "Fault properly rejected" if caught else "Fault missed!"))
    return out


def fetch_json(url: str) -> Dict[str, Any]:
    with urllib.request.urlopen(url, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> int:
    ap = argparse.ArgumentParser(description="Callidus OS pre-ROM hardware sensor verification suite")
    ap.add_argument("--self-test", action="store_true", help="Run golden vector + fault-injection tests")
    ap.add_argument("--url", help="Live /api/sensors/telemetry URL to sample and validate")
    ap.add_argument("--input", help="Path to a captured sensor telemetry JSON file")
    ap.add_argument("--report", help="Optional path to write JSON verification report")
    args = ap.parse_args()

    started = time.time()
    all_checks: List[Dict[str, Any]] = []

    if args.input:
        with open(args.input, "r", encoding="utf-8") as fh:
            sample = json.load(fh)
        all_checks.extend(validate_sample(sample))
    elif args.url:
        sample = fetch_json(args.url)
        all_checks.extend(validate_sample(sample))
    else:
        for mode, sample in build_golden_samples():
            all_checks.extend(validate_sample(sample, expected_mode=mode))
        all_checks.extend(run_negative_fault_tests())

    failed = [c for c in all_checks if not c["passed"]]
    passed_all = len(failed) == 0
    summary_by_sensor: Dict[str, Dict[str, int]] = {}
    for c in all_checks:
        s = c["sensor"]
        bucket = summary_by_sensor.setdefault(s, {"passed": 0, "failed": 0})
        if c["passed"]:
            bucket["passed"] += 1
        else:
            bucket["failed"] += 1

    report = {
        "schema": "callidus-sensor-suite-v1",
        "passed": passed_all,
        "totalChecks": len(all_checks),
        "failedChecks": len(failed),
        "durationMs": round((time.time() - started) * 1000, 2),
        "sensors": summary_by_sensor,
        "checks": all_checks,
    }

    if args.report:
        with open(args.report, "w", encoding="utf-8") as fh:
            json.dump(report, fh, indent=2)

    for s, counts in summary_by_sensor.items():
        status = "PASS" if counts["failed"] == 0 else "FAIL"
        print(f"  [{status}] {s}: {counts['passed']} passed, {counts['failed']} failed")
    for c in failed:
        print(f"  FAIL {c['sensor']}.{c['name']}: {c['detail']}", file=sys.stderr)

    if passed_all:
        print(f"PASS: Hardware sensor accuracy suite ({len(all_checks)} checks) verified for ROM build.")
        return 0
    print(f"FAIL: {len(failed)}/{len(all_checks)} sensor accuracy checks failed.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
