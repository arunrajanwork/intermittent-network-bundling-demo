"""Rank local pages from synthetic history, and read a cached bundle offline."""
import argparse
from collections import Counter
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent


def build_bundle(destination: Path) -> None:
    fixture = json.loads((ROOT / "fixture.json").read_text(encoding="utf-8"))
    visits = fixture["history"]
    pages = fixture["pages"]
    counts = Counter(visits)
    last_visit = {page: index for index, page in enumerate(visits)}
    ordered = sorted(counts, key=lambda page: (-counts[page], -last_visit[page], page))
    selected = ordered[:2]
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as bundle:
        for page in selected:
            bundle.writestr(f"{page}.txt", pages[page])
    print("Selected by visits, then recency:", ", ".join(selected))


def read_cached(bundle_path: Path, page: str) -> None:
    with ZipFile(bundle_path) as bundle:
        try:
            content = bundle.read(f"{page}.txt").decode("utf-8")
        except KeyError:
            print(f"MISS {page}")
        else:
            print(f"HIT {page}: {content}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build")
    build.add_argument("bundle", type=Path)
    read = commands.add_parser("read")
    read.add_argument("bundle", type=Path)
    read.add_argument("page")
    args = parser.parse_args()
    if args.command == "build":
        build_bundle(args.bundle)
    else:
        read_cached(args.bundle, args.page)


if __name__ == "__main__":
    main()
