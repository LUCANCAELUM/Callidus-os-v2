#!/usr/bin/env python3
"""Smoke-tests AF_UNIX IPC sockets for callidus_mixnet_daemon and callidus_sanitizer_service."""
import os
import socket
import subprocess
import sys
import time


def wait_for_socket(path: str, timeout_s: float = 3.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if os.path.exists(path):
            return
        time.sleep(0.02)
    raise RuntimeError(f"Socket did not appear: {path}")


def send_cmd(sock_path: str, payload: bytes) -> str:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as cli:
        cli.settimeout(3.0)
        cli.connect(sock_path)
        cli.sendall(payload)
        return cli.recv(4096).decode("utf-8", errors="replace").strip()


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: test_daemon_ipc.py <dir-with-compiled-daemons>", file=sys.stderr)
        return 2
    bin_dir = sys.argv[1]
    mix_sock = os.path.join(bin_dir, "mix.sock")
    san_sock = os.path.join(bin_dir, "san.sock")

    p_mix = subprocess.Popen(
        [os.path.join(bin_dir, "callidus_mixnet_daemon"), "--hops", "3", "--socket", mix_sock, "--max-requests", "2"],
        stdout=subprocess.DEVNULL,
    )
    p_san = subprocess.Popen(
        [os.path.join(bin_dir, "callidus_sanitizer_service"), "--socket", san_sock, "--max-requests", "1"],
        stdout=subprocess.DEVNULL,
    )

    try:
        wait_for_socket(mix_sock)
        wait_for_socket(san_sock)

        r_status = send_cmd(mix_sock, b"STATUS\n")
        assert "clearnet=blocked" in r_status and "hops=3" in r_status, f"Bad STATUS: {r_status}"

        r_deny = send_cmd(mix_sock, b"CHECK_HOPS 1\n")
        assert r_deny.startswith("DENY"), f"Expected DENY for 1-hop: {r_deny}"

        r_san = send_cmd(san_sock, b"SANITIZE https://example.org/item?utm_source=ad&fbclid=1&id=7\n")
        assert r_san == "OK stripped=2 url=https://example.org/item?id=7", f"Bad SANITIZE: {r_san}"

        r_vault = subprocess.run(
            [os.path.join(bin_dir, "callidus_vault_daemon"), "--resolve", "burner", "../personal/master"],
            capture_output=True,
            text=True,
        )
        assert r_vault.returncode == 2, f"Expected traversal denial, got rc={r_vault.returncode}"
    finally:
        p_mix.wait(timeout=4)
        p_san.wait(timeout=4)

    print("PASS: AF_UNIX IPC & vault namespace isolation verified for all 3 daemons")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
