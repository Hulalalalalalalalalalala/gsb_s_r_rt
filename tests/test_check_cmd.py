"""check subcommand contract."""

import io
from contextlib import redirect_stdout

from incident_cli.cli import main


def test_check_prints_exactly_ok_line() -> None:
    buf = io.StringIO()
    with redirect_stdout(buf):
        code = main(["check"])
    assert code == 0
    assert buf.getvalue().strip() == "ok"
