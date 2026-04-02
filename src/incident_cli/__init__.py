"""Incident CLI package."""

import importlib.metadata
from pathlib import Path

try:
    __version__ = importlib.metadata.version("incident-cli")
except importlib.metadata.PackageNotFoundError:
    __version__ = (Path(__file__).resolve().parents[2] / "VERSION").read_text().strip()
