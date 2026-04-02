.PHONY: install test

# Intentionally wrong: non-editable install; README claims editable workflow.
install:
	pip install ".[dev]"

test:
	cd src && python -m pytest -q ../tests
