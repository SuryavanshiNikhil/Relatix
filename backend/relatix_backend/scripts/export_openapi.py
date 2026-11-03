import argparse
import json
import os
from pathlib import Path

os.environ.setdefault("RELATIX_TOKEN", "openapi-export-token-" + "0" * 32)
os.environ.setdefault("RELATIX_PORT", "8765")

from relatix_backend.main import app  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Export the Relatix OpenAPI document.")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("../src/shared/api/openapi.json"),
        help="Output path for the OpenAPI JSON document.",
    )
    args = parser.parse_args()

    output = args.out.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(app.openapi(), indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(output)


if __name__ == "__main__":
    main()
