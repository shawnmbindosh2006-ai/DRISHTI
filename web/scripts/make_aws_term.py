#!/usr/bin/env python3
"""Render web/public/_awsterm.html from docs/aws_verification.txt.

The HTML is a recording prop: it type-animates the *real* output captured from
package_lambda.py / sam validate / aws_check.py / sam build / unittest so the
demo video can show it legibly at 1080p. Nothing here is simulated output --
regenerate docs/aws_verification.txt by rerunning those commands and this page
follows. The page is gitignored; the captured log is the artifact that is kept.
"""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE.parent
SRC = WEB / "docs" / "aws_verification.txt"
TPL = HERE / "_awsterm.tpl.html"
OUT = WEB / "public" / "_awsterm.html"


def main() -> None:
    lines = [l.rstrip() for l in SRC.read_text().splitlines()]
    OUT.write_text(TPL.read_text().replace("__LINES__", json.dumps(lines)))
    print(f"wrote {OUT} ({len(lines)} lines from {SRC.name})")


if __name__ == "__main__":
    main()
