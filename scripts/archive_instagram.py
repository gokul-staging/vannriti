#!/usr/bin/env python3
"""Build an oldest-first local Vannriti archive from an Instagram post export."""

import argparse
import csv
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
IST = timezone(timedelta(hours=5, minutes=30))
PROFILE = "vannriti"
TYPES = {"Post", "Reel", "Carousel"}


def read_export(source, sheet=None):
    rows = json.loads(source.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected a JSON list of Instagram posts.")
    seen = set()
    for row in rows:
        code = row["shortcode"]
        if not re.fullmatch(r"[A-Za-z0-9_-]{5,32}", code) or code in seen:
            raise ValueError(f"Invalid or duplicate shortcode: {code}")
        if row["typename"] not in TYPES:
            raise ValueError(f"Unknown post type for {code}")
        seen.add(code)
    if sheet:
        # The supplied .xls is a UTF-8 tab-separated table with a BOM.
        with sheet.open(encoding="utf-8-sig", newline="") as handle:
            codes = [r["Shortcode"] for r in csv.DictReader(handle, delimiter="\t")]
        if len(codes) != len(seen) or set(codes) != seen:
            raise ValueError("The post IDs in the spreadsheet and JSON differ.")
    return sorted(rows, key=lambda r: (int(r["timestamp"]), r["shortcode"]))


def fetch(url, *, page=False):
    parsed = urlsplit(url)
    host = parsed.hostname or ""
    allowed = (host == "www.instagram.com" if page else
               host.endswith((".cdninstagram.com", ".fbcdn.net")))
    if parsed.scheme != "https" or not allowed:
        raise ValueError("Unexpected media host")
    request = Request(url, headers={"Accept": "text/html" if page else "image/jpeg,image/webp,image/png"})
    with urlopen(request, timeout=35) as response:
        limit = (6 if page else 30) * 1024 * 1024
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Unexpectedly large response")
        return data


def embed_media(code):
    """A single displayUrl only represents the first slide of a carousel."""
    html = fetch(f"https://www.instagram.com/p/{code}/embed/captioned/", page=True).decode()
    match = re.search(r'"contextJSON"\s*:\s*', html)
    if not match:
        raise ValueError("No public embed data")
    encoded, _ = json.JSONDecoder().raw_decode(html, match.end())
    node = json.loads(encoded)["gql_data"]["shortcode_media"]
    if node["shortcode"] != code or node["owner"]["username"].lower() != PROFILE:
        raise ValueError("Unexpected post or account")
    children = node.get("edge_sidecar_to_children", {}).get("edges", [])
    return [item["node"] for item in children] or [node]


def extension(data):
    if data.startswith(b"\xff\xd8\xff") and data.rstrip().endswith(b"\xff\xd9"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return ".webp"
    raise ValueError("Invalid or incomplete image")


def write_json(path, value):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(path)


def file_record(path, root, kind):
    with path.open("rb") as handle:
        checksum = hashlib.file_digest(handle, "sha256").hexdigest()
    return {"kind": kind, "path": path.relative_to(root).as_posix(), "sha256": checksum}


def check_file(entry, root):
    path = (root / entry["path"]).resolve()
    return (path.is_relative_to(root.resolve()) and path.is_file()
            and file_record(path, root.resolve(), entry["kind"])["sha256"] == entry["sha256"])


def archive_post(row, out, videos):
    code, kind = row["shortcode"], row["typename"]
    date = datetime.fromtimestamp(int(row["timestamp"]), IST)
    folder = out / f"{date.date()}_{code}"
    folder.mkdir(exist_ok=True)
    metadata = folder / "post.json"
    post = {
        "shortcode": code, "id": str(row["id"]), "type": kind,
        "published": date.isoformat(), "caption": row.get("caption") or "",
        "url": f"https://www.instagram.com/{'reel' if kind == 'Reel' else 'p'}/{code}/",
        "likes": row.get("likeCount"), "comments": row.get("commentCount"),
        "media": [], "issues": [],
    }
    # A resumed run does not depend on the original CDN signatures staying valid.
    if metadata.exists():
        previous = json.loads(metadata.read_text(encoding="utf-8"))
        if (previous["type"] == kind and previous["media"] and not previous["issues"]
                and all(check_file(f, out) for f in previous["media"])):
            post["media"] = previous["media"]
    if not post["media"]:
        slides = [{"display_url": row.get("displayUrl"), "is_video": row.get("isVideo")}]
        if kind == "Carousel":
            try:
                slides = embed_media(code)
                if len(slides) < 2:
                    post["issues"].append("Only the cover of this carousel was available.")
            except (ValueError, KeyError, TypeError, OSError) as exc:
                post["issues"].append(f"Carousel unavailable ({type(exc).__name__}).")
        for index, slide in enumerate(slides, start=1):
            try:
                try:
                    data = fetch(slide["display_url"] or "")
                    suffix = extension(data)
                except (URLError, ValueError, TimeoutError):
                    # Fetch a fresh image reference for expired export links.
                    data = fetch(embed_media(code)[index - 1]["display_url"])
                    suffix = extension(data)
                path = folder / f"{index:02}{suffix}"
                path.write_bytes(data)
                role = "poster" if slide.get("is_video") or kind == "Reel" else "photo"
                post["media"].append(file_record(path, out, role))
            except (ValueError, TypeError, KeyError, IndexError, OSError) as exc:
                post["issues"].append(f"Slide {index} unavailable ({type(exc).__name__}).")
    # User-supplied originals can be included without relying on expiring video URLs.
    if videos and kind == "Reel":
        local = next((videos / (code + ext) for ext in (".mp4", ".mov", ".m4v")
                      if (videos / (code + ext)).is_file()), None)
        if local:
            dest = folder / ("reel" + local.suffix)
            shutil.copyfile(local, dest)
            post["media"] = [m for m in post["media"] if m["kind"] != "video"]
            post["media"].append(file_record(dest, out, "video"))
    write_json(metadata, post)
    return post


def write_index(out, posts):
    write_json(out / "posts.json", posts)
    with (out / "posts.csv").open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.writer(handle)
        writer.writerow(["Published (IST)", "Shortcode", "Type", "Caption", "Likes",
                         "Comments", "Instagram", "Local media"])
        for p in posts:
            caption = p["caption"]
            if caption.lstrip().startswith(("=", "+", "-", "@")):
                caption = "'" + caption
            writer.writerow([p["published"], p["shortcode"], p["type"], caption,
                             p["likes"], p["comments"], p["url"],
                             " | ".join(m["path"] for m in p["media"])])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="JSON export with shortcode and displayUrl")
    parser.add_argument("--sheet", type=Path, help="optional tab-delimited .xls to cross-check")
    parser.add_argument("--videos", type=Path, help="original local Reel files named SHORTCODE.mp4 or .mov")
    parser.add_argument("--out", type=Path, default=ROOT / "archive" / "instagram")
    args = parser.parse_args()
    out = args.out.resolve()
    if out.is_relative_to(ROOT / "docs"):
        parser.error("Choose an archive folder outside the published site.")
    rows = read_export(args.export, args.sheet)
    out.mkdir(parents=True, exist_ok=True)
    posts = []
    for index, row in enumerate(rows, 1):
        post = archive_post(row, out, args.videos)
        posts.append(post)
        print(f"{index:02}/{len(rows)}  {post['published'][:10]}  {post['shortcode']}  "
              f"{len(post['media'])} file(s)", *post["issues"], flush=True)
    write_index(out, posts)
    media = [m for p in posts for m in p["media"]]
    print(f"{len(posts)} posts. " + ", ".join(
        f"{sum(m['kind'] == kind for m in media)} {kind}s" for kind in ("photo", "poster", "video")))
    print(f"Archive written to {out}")
    return int(any(p["issues"] for p in posts))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, KeyError, OSError) as error:
        sys.exit(f"Archive error: {error}")
