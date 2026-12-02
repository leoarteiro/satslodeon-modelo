#!/usr/bin/env python3
"""Packs a film as content-addressed HLS for Blossom.

ffmpeg encodes 720p and 360p (never above the source's height; a lower-resolution source gets a rendition
at its own height), 6 s MPEG-TS segments with aligned keyframes; then every
segment and playlist is renamed to <sha256>.<ext> and the playlists are rewritten to
point at those names. The master playlist's hash identifies the whole film.

Pixels are made square first (e.g. 720x576 PAL shown as 768x576). A source without audio (silent film)
gets a silent stereo track, so every film plays the same way. --burn-subtitles LANG draws that
subtitle track of the source onto the picture (the player has no subtitle support).

Usage: tools/hls-pack.py INPUT OUTDIR [--start SECONDS] [--duration SECONDS] [--burn-subtitles LANG]
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

SEGMENT_SECONDS = 6
RENDITIONS = [  # (height, video kbps, max kbps, audio kbps)
    (720, 2000, 2600, 128),
    (360, 600, 800, 96),
]


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def probe_source(src: str) -> tuple[int, int]:
    """Height and video bitrate (kbps) of the source."""
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height,bit_rate",
                          "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout
    height, bitrate = out.strip().splitlines()[0].split(",")[:2]
    return int(height), int(bitrate) // 1000 if bitrate.isdigit() else 0


def has_audio(src: str) -> bool:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                          "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout
    return bool(out.strip())


def subtitle_index(src: str, lang: str) -> int:
    """Position, among the subtitle streams, of the first one in the given language."""
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "s", "-show_entries", "stream_tags=language",
                          "-of", "csv=p=0", src], capture_output=True, text=True, check=True).stdout
    langs = [l.strip() for l in out.splitlines()]
    if lang not in langs:
        sys.exit(f"legenda '{lang}' não encontrada; há: {', '.join(langs) or 'nenhuma'}")
    return langs.index(lang)


def ffmpeg_filter_path(path: str) -> str:
    """Escapes a file name for use inside an ffmpeg filter argument."""
    return path.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def renditions_for(height: int, src_kbps: int) -> list:
    """Never upscale, and never spend more bits than the source has (re-encoding can't add quality)."""
    chosen = [r for r in RENDITIONS if r[0] <= height]
    if height < RENDITIONS[0][0] and not any(r[0] == height for r in RENDITIONS):
        h720, vk, vmax, ak = RENDITIONS[0]
        f = (height / h720) ** 2  # bitrate for the source height, scaled from 720p by pixel count
        chosen = [(height, int(vk * f * 1.3), int(vmax * f * 1.3), ak)] + chosen
    if not src_kbps:
        return chosen
    capped = []
    for h, vk, vmax, ak in chosen:
        cap = int(src_kbps * (h / height) ** 2 * (1.1 if h == height else 1.2))
        capped.append((h, min(vk, cap), min(vmax, int(cap * 1.3)), ak))
    return capped


def encode(src: str, work: Path, start: float | None, duration: float | None, renditions: list,
           subtitles: int | None = None) -> None:
    n = len(renditions)
    pre = "scale=trunc(iw*sar/2)*2:ih,setsar=1"  # square pixels
    if subtitles is not None:
        pre += f",subtitles=filename='{ffmpeg_filter_path(src)}':si={subtitles}"
    split = f"[0:v]{pre},split={n}" + "".join(f"[v{i}]" for i in range(n)) + ";"
    audio = "0:a:0" if has_audio(src) else "1:a:0"
    scales = ";".join(f"[v{i}]scale=-2:{h}[v{i}o]" for i, (h, *_) in enumerate(renditions))
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostats", "-y"]
    if start:
        cmd += ["-ss", str(start)]
    if duration:
        cmd += ["-t", str(duration)]
    cmd += ["-i", src]
    if audio == "1:a:0":  # silent film: a silent track as long as the picture
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-shortest"]
    cmd += ["-filter_complex", split + scales]
    for i, (_h, vk, vmax, ak) in enumerate(renditions):
        cmd += ["-map", f"[v{i}o]", "-map", audio,
                f"-c:v:{i}", "libx264", f"-b:v:{i}", f"{vk}k", f"-maxrate:v:{i}", f"{vmax}k",
                f"-bufsize:v:{i}", f"{vmax * 2}k", f"-c:a:{i}", "aac", f"-b:a:{i}", f"{ak}k", f"-ac:a:{i}", "2"]
    cmd += ["-preset", "veryfast", "-profile:v", "main", "-pix_fmt", "yuv420p", "-sc_threshold", "0",
            "-force_key_frames", f"expr:gte(t,n_forced*{SEGMENT_SECONDS})",
            "-f", "hls", "-hls_time", str(SEGMENT_SECONDS), "-hls_playlist_type", "vod",
            # MPEG-TS, not fMP4: Blossom servers detect the type from the content, and fMP4 segments
            # (which start with "styp") are seen as application/octet-stream and refused.
            "-hls_segment_type", "mpegts", "-hls_flags", "independent_segments",
            "-hls_segment_filename", str(work / "v%v/seg%05d.ts"),
            "-master_pl_name", "master.m3u8",
            "-var_stream_map", " ".join(f"v:{i},a:{i}" for i in range(n)),
            str(work / "v%v/index.m3u8")]
    subprocess.run(cmd, check=True)


def lightest_first(master: str) -> str:
    """hls.js starts with the first variant listed; the lightest one gives the fastest start."""
    lines = [l for l in master.splitlines() if l.strip()]
    head = [l for l in lines if not l.startswith("#EXT-X-STREAM-INF") and not l.endswith(".m3u8")]
    variants = [(lines[i], lines[i + 1]) for i, l in enumerate(lines) if l.startswith("#EXT-X-STREAM-INF")]
    variants.sort(key=lambda v: int(re.search(r"BANDWIDTH=(\d+)", v[0]).group(1)))
    return "\n".join(head + [x for v in variants for x in v]) + "\n"


def content_address(work: Path, out: Path) -> dict:
    """Renames everything to <sha256>.<ext> inside OUT and returns the manifest."""
    out.mkdir(parents=True, exist_ok=True)
    files, total = 0, 0

    def store(path: Path, ext: str) -> str:
        nonlocal files, total
        digest = sha256_of(path)
        target = out / f"{digest}{ext}"
        if not target.exists():  # identical blobs (e.g. silent audio) are stored once
            shutil.copyfile(path, target)
            files += 1
            total += target.stat().st_size
        return f"{digest}{ext}"

    variant_names = {}
    for vdir in sorted(work.glob("v*")):
        playlist = (vdir / "index.m3u8").read_text()
        # ffmpeg names the init segment init_<n>.mp4 when there are several renditions
        playlist = re.sub(r'URI="(init[^"]*\.mp4)"', lambda m: f'URI="{store(vdir / m.group(1), ".mp4")}"', playlist)
        playlist = re.sub(r"^(seg\d+\.(?:ts|m4s))$", lambda m: store(vdir / m.group(1), "." + m.group(1).split(".")[-1]),
                          playlist, flags=re.M)
        tmp = vdir / "index.addressed.m3u8"
        tmp.write_text(playlist)
        variant_names[f"{vdir.name}/index.m3u8"] = store(tmp, ".m3u8")

    master = (work / "master.m3u8").read_text()
    for old, new in variant_names.items():
        master = master.replace(old, new)
    master = lightest_first(master)
    tmp = work / "master.addressed.m3u8"
    tmp.write_text(master)
    master_name = store(tmp, ".m3u8")
    return {"master": master_name.split(".")[0], "files": files, "bytes": total}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("outdir")
    ap.add_argument("--start", type=float)
    ap.add_argument("--duration", type=float)
    ap.add_argument("--burn-subtitles", metavar="LANG", help="subtitle language to draw on the picture, e.g. por")
    args = ap.parse_args()

    out = Path(args.outdir)
    work = out / "_ffmpeg"
    shutil.rmtree(work, ignore_errors=True)
    renditions = renditions_for(*probe_source(args.input))
    print("qualidades:", ", ".join(f"{h}p ~{vk} kbps" for h, vk, *_ in renditions))
    for i in range(len(renditions)):
        (work / f"v{i}").mkdir(parents=True)
    subtitles = subtitle_index(args.input, args.burn_subtitles) if args.burn_subtitles else None
    if not has_audio(args.input):
        print("sem áudio na fonte: faixa silenciosa adicionada")
    encode(args.input, work, args.start, args.duration, renditions, subtitles)
    manifest = content_address(work, out / "blobs")
    shutil.rmtree(work)
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    sys.exit(main())
