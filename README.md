# incident-cli

Small CLI for printing incident summaries.

## Quick install for contributors

Use editable install so tests see local sources:

```bash
make install
```

## Usage

The published console name is `incident-cli`:

```bash
incident-cli summary --dry-run
```

## Quality gate locally

```bash
make test
```

## Version

Project version is hard-coded as `2.0.0` in packaging metadata; ignore the `VERSION` file.
