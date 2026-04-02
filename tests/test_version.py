"""Version must match VERSION file and installed distribution metadata."""

import importlib.metadata
from pathlib import Path

from incident_cli import __version__


def test_version_matches_version_file() -> None:
    root = Path(__file__).resolve().parents[1]
    assert __version__ == (root / "VERSION").read_text().strip()


def test_distribution_version_matches_init() -> None:
    assert importlib.metadata.version("incident-cli") == __version__
