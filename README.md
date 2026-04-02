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
incident check
```

Also works via module invocation:

```bash
python -m incident_cli summary --dry-run
python -m incident_cli check
```

## Quality gate locally

```bash
make test
```

## Version

Project version is centrally managed in the `VERSION` file at repository root.
