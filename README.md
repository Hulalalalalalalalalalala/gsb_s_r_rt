# incident-cli

Small CLI for printing incident summaries.

## Quick install for contributors

Use editable install so tests see local sources:

```bash
make install
```

## Usage

The published console name is `incident`:

```bash
incident summary --dry-run
```

## Quality gate locally

```bash
make test
```

## Version

Project version is maintained in `VERSION` file; it is the single source of truth for all version information.
