"""Incident CLI package."""

from pathlib import Path

try:
    from importlib.metadata import version
    __version__ = version("incident-cli")
except (ImportError, Exception):
    _version_file = Path(__file__).resolve().parents[2] / "VERSION"
    __version__ = _version_file.read_text().strip()
