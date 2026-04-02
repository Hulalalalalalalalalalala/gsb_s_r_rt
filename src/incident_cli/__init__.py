"""Incident CLI package."""

from pathlib import Path

try:
    from importlib.metadata import version
    __version__ = version("incident-cli")
except (ImportError, Exception):
    try:
        pkg_dir = Path(__file__).resolve().parents[2]
        __version__ = (pkg_dir / "VERSION").read_text().strip()
    except Exception:
        __version__ = "0.0.0"
