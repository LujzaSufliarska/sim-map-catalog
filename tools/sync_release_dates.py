"""Add reproducible build and GitHub publication times to catalog package records."""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen


TAG_URL = re.compile(r"/releases/download/([^/]+)/")
FIELDS = ("map_id", "map_revision", "package_version", "platform", "architecture")


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def identity(package):
    return tuple(package[field] for field in FIELDS)


def timestamp(value):
    if isinstance(value, datetime):
        value = value.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    if not isinstance(value, str) or not value.endswith("Z"):
        raise ValueError("Expected an ISO 8601 UTC timestamp.")
    datetime.fromisoformat(value[:-1] + "+00:00")
    return value


def github_releases(repository):
    request = Request(
        f"https://api.github.com/repos/{repository}/releases?per_page=100",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "Pedestrian-Map-Catalog"},
    )
    with urlopen(request, timeout=30) as response:
        releases = json.load(response)
    return {release["tag_name"]: release for release in releases}


def local_build_times(root):
    times = {}
    if root is None:
        return times
    root = root.resolve()

    # Catalog creation is the best available evidence for historical shared packages.
    for path in root.rglob("catalog.json"):
        try:
            packages = load(path).get("packages", [])
        except (OSError, ValueError, json.JSONDecodeError):
            continue
        value = timestamp(datetime.fromtimestamp(path.stat().st_mtime, timezone.utc))
        for package in packages:
            if not isinstance(package, dict) or not all(field in package for field in FIELDS):
                continue
            key = identity(package)
            if key not in times or value < times[key]:
                times[key] = value

    # A successful native report is more precise for map packages.
    for path in root.rglob("build-report.json"):
        try:
            report = load(path)
        except (OSError, ValueError, json.JSONDecodeError):
            continue
        if report.get("outcome") != "built" or not all(
            report.get(field) for field in ("map_id", "map_revision", "package_version", "platform", "architecture")
        ):
            continue
        key = tuple(report[field] for field in FIELDS)
        value = timestamp(datetime.fromtimestamp(path.stat().st_mtime, timezone.utc))
        if key not in times or value > times[key]:
            times[key] = value
    return times


def release_tag(package):
    for file in package.get("files", []):
        match = TAG_URL.search(file.get("url", ""))
        if match:
            return match.group(1)
    return "-".join(package[field] for field in FIELDS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("metadata", type=Path)
    parser.add_argument("--repository", default="LujzaSufliarska/sim-map-catalog")
    parser.add_argument("--build-reports", type=Path)
    args = parser.parse_args()

    catalog = load(args.catalog)
    if catalog.get("schema_version") != 1 or not isinstance(catalog.get("packages"), list):
        raise ValueError("Unsupported catalog.")
    releases = github_releases(args.repository)
    build_times = local_build_times(args.build_reports)

    for package in catalog["packages"]:
        tag = release_tag(package)
        release = releases.get(tag)
        if release is None or not release.get("published_at"):
            raise ValueError(f"No published GitHub release found for {tag}.")
        package["built_at"] = timestamp(
            package.get("built_at") or build_times.get(identity(package)) or release["created_at"]
        )
        package["published_at"] = timestamp(release["published_at"])

        metadata_path = args.metadata / f"{tag}.json"
        if not metadata_path.is_file():
            raise FileNotFoundError(f"Missing package metadata: {metadata_path}")
        metadata = load(metadata_path)
        metadata["built_at"] = package["built_at"]
        metadata["published_at"] = package["published_at"]
        write(metadata_path, metadata)

    write(args.catalog, catalog)
    print(f"Updated {len(catalog['packages'])} package records.")


if __name__ == "__main__":
    main()
