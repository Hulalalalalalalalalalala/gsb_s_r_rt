"""Smoke tests for summary subcommand."""

from incident_cli.cli import main


def test_summary_runs() -> None:
    assert main(["summary"]) == 0


def test_summary_dry_run() -> None:
    assert main(["summary", "--dry-run"]) == 0
