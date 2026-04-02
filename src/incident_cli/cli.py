"""Command-line interface implementation."""

from __future__ import annotations

import argparse


def main(argv: list[str] | None = None) -> int:
    """Entry point for the incident CLI."""
    parser = argparse.ArgumentParser(prog="incident")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check", help="Run health check")
    summary = sub.add_parser("summary", help="Print a one-line incident summary")
    summary.add_argument("--dry-run", action="store_true", help="Do not perform side effects")
    args = parser.parse_args(argv)
    if args.cmd == "check":
        print("ok")
    elif args.cmd == "summary":
        print("dry-run: no changes" if args.dry_run else "incident summary: ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
