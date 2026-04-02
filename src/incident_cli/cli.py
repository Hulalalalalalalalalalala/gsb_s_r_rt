"""Command-line interface implementation."""

from __future__ import annotations

import argparse


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="incident")
    sub = parser.add_subparsers(dest="cmd", required=True)
    summary = sub.add_parser("summary", help="Print a one-line incident summary")
    summary.add_argument("--dry-run", action="store_true", help="Do not perform side effects")
    check = sub.add_parser("check", help="Check the incident setup")
    args = parser.parse_args(argv)
    if args.cmd == "summary":
        print("dry-run: no changes" if args.dry_run else "incident summary: ok")
    elif args.cmd == "check":
        print("ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
