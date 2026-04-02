"""Command-line interface implementation."""

from __future__ import annotations

import argparse


def main(argv: list[str] | None = None) -> int:
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(prog="incident")
    sub = parser.add_subparsers(dest="cmd", required=True)
    summary = sub.add_parser("summary", help="Print a one-line incident summary")
    summary.add_argument("--dry-run", action="store_true", help="Do not perform side effects")
    sub.add_parser("check", help="Perform health check")
    args = parser.parse_args(argv)
    if args.cmd == "summary":
        print("dry-run: no changes" if args.dry_run else "incident summary: ok")
    elif args.cmd == "check":
        print("ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
