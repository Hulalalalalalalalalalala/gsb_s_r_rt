"""CLI must work via python -m after install (integration-level)."""

import subprocess
import sys


def test_module_invocation_summary() -> None:
    proc = subprocess.run(
        [sys.executable, "-m", "incident_cli", "summary"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    assert "summary" in proc.stdout.lower()


def test_module_invocation_check_outputs_ok_line() -> None:
    proc = subprocess.run(
        [sys.executable, "-m", "incident_cli", "check"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    assert proc.stdout.strip() == "ok"
