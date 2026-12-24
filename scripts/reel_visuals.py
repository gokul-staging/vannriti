#!/usr/bin/env python3
"""Archive the visual track alone from the Reel links in Vannriti's JSON export.

Read MP4 sample tables first. Request only the visual byte ranges, in batches.
Do not download a complete multiplexed file or request soundtrack samples.
Requires FFmpeg and unexpired Instagram CDN URLs supporting byte ranges.
"""

import argparse
from contextlib import closing
from email.parser import BytesParser
from http.client import HTTPSConnection
from pathlib import Path
import re
from struct import iter_unpack, unpack_from
import subprocess
import tempfile
from urllib.parse import urlsplit

from archive_instagram import ROOT, read_export


def require(condition, message):
    if not condition:
        raise ValueError(message)


def ranges(connection, resource, requested):
    """Return only exact partial responses. Offsets are end-exclusive."""
    value = ",".join(f"{a}-{b-1}" for a, b in requested)
    connection.request("GET", resource, headers={"Range": f"bytes={value}"})
    response = connection.getresponse()
    require(response.status == 206, f"Range request returned {response.status}")
    mime = response.headers.get_content_type()
    if len(requested) > 1:
        require(mime == "multipart/byteranges", "No multi-range support")
        limit = sum(b - a + 1024 for a, b in requested) + 1024
        raw = b"Content-Type: " + response.headers["Content-Type"].encode() + b"\r\n\r\n"
        parts = BytesParser().parsebytes(raw + response.read(limit)).get_payload()
        require(isinstance(parts, list), "Malformed multipart data")
        chunks = [(part["Content-Range"], part.get_payload(decode=True)) for part in parts]
    else:
        start, end = requested[0]
        require(mime == "video/mp4", "Not an MP4 resource")
        chunks = [(response.headers["Content-Range"], response.read(end - start + 1))]
    result = {}
    for label, payload in chunks:
        match = re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)", label or "")
        require(match, "Invalid partial response")
        start, last, size = map(int, match.groups())
        require((start, last + 1) in requested and len(payload) == last + 1 - start
                and last < size, "Unexpected byte range")
        result[start] = payload
    require(len(result) == len(requested), "Missing range")
    return result


def boxes(data):
    offset = 0
    while offset + 8 <= len(data):
        length, name = unpack_from(">I4s", data, offset)
        require(8 <= length <= len(data) - offset, "Unsupported MP4 box size")
        yield name, data[offset + 8:offset + length]
        offset += length


def sample_spans(track):
    """Map ISO BMFF stsc, stco/co64 and stsz tables to absolute file spans."""
    media = dict(boxes(track))[b"mdia"]
    fields = dict(boxes(media))
    kind = fields[b"hdlr"][8:12]
    tables = dict(boxes(dict(boxes(fields[b"minf"]))[b"stbl"]))
    count, samples = unpack_from(">II", tables[b"stsz"], 4)
    require(0 < samples < 2_000_000, "Unsupported sample count")
    sizes = ([count] * samples if count else
             [n for (n,) in iter_unpack(">I", tables[b"stsz"][12:])])
    require(len(sizes) == samples, "Invalid sample sizes")
    fmt, offsets = ((">I", tables[b"stco"]) if b"stco" in tables else
                    (">Q", tables[b"co64"]))
    starts = [n for (n,) in iter_unpack(fmt, offsets[8:])]
    runs = list(iter_unpack(">III", tables[b"stsc"][8:]))
    require(runs and runs[0][0] == 1, "Invalid chunk table")
    spans = []
    run = index = 0
    for i, start in enumerate(starts, 1):
        if run + 1 < len(runs) and runs[run + 1][0] == i:
            run += 1
        length = runs[run][1]
        end = start + sum(sizes[index:index + length])
        index += length
        require(end > start and index <= samples, "Invalid sample span")
        spans.append((start, end, kind))
    require(index == samples, "Incomplete sample mapping")
    return spans


def visual_spans(moov, lower, upper):
    samples = sorted(span for name, track in boxes(moov) if name == b"trak"
                     for span in sample_spans(track))
    last = lower
    visual = []
    for start, end, kind in samples:
        require(last <= start < end <= upper, "Overlapping or invalid media chunks")
        last = end
        if kind == b"vide":
            if visual and visual[-1][1] == start:
                start = visual.pop()[0]
            visual.append((start, end))
    require(visual, "No visual samples")
    return visual


def visual_header(moov):
    # Mark non-visual track descriptions as unused space. Chunk offsets stay
    # valid and FFmpeg never tries to interpret the holes in the sparse file.
    data = bytearray(moov)
    pos = 0
    for name, box in boxes(moov):
        if name == b"trak":
            media = dict(boxes(box))[b"mdia"]
            if dict(boxes(media))[b"hdlr"][8:12] != b"vide":
                data[pos + 4:pos + 8] = b"free"
        pos += len(box) + 8
    return data


def download(url, dest):
    parsed = urlsplit(url)
    require(parsed.scheme == "https" and parsed.hostname.endswith((".fbcdn.net", ".cdninstagram.com")),
            "Unexpected Reel host")
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        work = Path(tmp) / "visual-only.mp4"
        with closing(HTTPSConnection(parsed.hostname, timeout=40)) as conn, work.open("wb") as output:
            def read(start, length):
                return ranges(conn, parsed.path + "?" + parsed.query, [(start, start + length)])[start]

            pos = 0
            moov = limits = None
            for _ in range(10):
                header = read(pos, 8)
                size, name = unpack_from(">I4s", header)
                require(8 <= size <= 256_000_000, "Unsupported MP4 size")
                output.seek(pos)
                output.write(header)
                if name in (b"ftyp", b"moov"):
                    require(size < 4_000_000, "Invalid metadata")
                    payload = read(pos + 8, size - 8)
                    if name == b"moov":
                        moov = payload
                        payload = visual_header(moov)
                    output.write(payload)
                if name == b"mdat":
                    limits = (pos + 8, pos + size)
                    output.truncate(pos + size)
                pos += size
                if moov and limits:
                    break
            require(moov and limits, "Missing media or track metadata")
            chunks = visual_spans(moov, *limits)
            for i in range(0, len(chunks), 32):
                parts = ranges(conn, parsed.path + "?" + parsed.query, chunks[i:i+32])
                for offset, content in parts.items():
                    output.seek(offset)
                    output.write(content)
        finished = Path(tmp) / "reel.mp4"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(work),
                        "-map", "0:v:0", "-an", "-c:v", "copy", "-movflags", "faststart",
                        str(finished)], check=True)
        finished.replace(dest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("--only", help="process just this shortcode")
    args = parser.parse_args()
    dest = ROOT / "archive" / "visuals"
    dest.mkdir(parents=True, exist_ok=True)
    errors = []
    for post in read_export(args.export):
        code = post["shortcode"]
        if post["typename"] != "Reel" or (args.only and code != args.only):
            continue
        target = dest / (code + ".mp4")
        if target.is_file():
            continue
        try:
            download(post["videoUrl"], target)
            print(code, target.stat().st_size, "bytes", flush=True)
        except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
            print(code, type(exc).__name__, str(exc)[:120], flush=True)
            errors.append(code)
    if errors:
        raise SystemExit(f"Could not save {len(errors)} visual tracks. Local originals can be supplied instead.")


if __name__ == "__main__":
    main()
