"""Renders the Lumi scenes with HyperFrames and packs them for the app.

    python animations/lumi/build.py                 all scenes -> assets/lumi/*.webp
    python animations/lumi/build.py danger bite     only these scenes
                                                    (hello also writes the launch image)
    python animations/lumi/build.py --sheet out.png a few frames of each, to look at

`hyperframes snapshot` captures the frames, so FFmpeg isn't needed. A screenshot
has no transparency, so index.html draws each scene on black and on white, and the
difference between the two gives every pixel's alpha.

Needs Node, numpy, Pillow and Chrome. If HyperFrames can't start its own browser,
set HYPERFRAMES_BROWSER_PATH to an installed Chrome.
"""
import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "assets" / "lumi"
CLI = ROOT / ".claude" / "skills" / "hyperframes" / "scripts" / "plugin-cli.mjs"
FPS = 20
SIZE = 320  # sharp up to about 107 pt on a 3x phone and 160 pt on a 2x one
WORKERS = 6

# How often each plays (0 = forever) and the moment, in seconds, used as its still.
PLAYS = {"hello": (1, 1.0), "success": (2, 0.5), "info": (2, 0.9), "warning": (2, 0.7),
         "danger": (2, 1.6), "bite": (1, 1.2), "calm": (0, 0.0), "happy": (0, 0.0),
         "loading": (0, 0.0), "sleepy": (0, 0.0), "reading": (0, 0.0), "shy": (1, 1.55),
         "love": (1, 1.9), "wow": (1, 1.55), "idea": (1, 1.9), "portrait": (1, 0.0)}


def scenes():
    html = (HERE / "index.html").read_text(encoding="utf-8")
    found = re.findall(r'<div id="(\w+)" class="clip scene" data-start="([\d.]+)" data-duration="([\d.]+)"', html)
    return {name: (float(start), float(length)) for name, start, length in found}


def capture(times, folder):
    """Captures the given moments (seconds) into folder, split over a few browsers."""
    times = sorted(set(times))
    chunks = [times[i::WORKERS] for i in range(WORKERS) if times[i::WORKERS]]

    def run(job):
        index, chunk = job
        out = Path(folder) / str(index)
        cmd = ["node", str(CLI)] if CLI.exists() else [shutil.which("npx") or "npx", "--yes", "hyperframes"]
        cmd += ["snapshot", ".", "--no-end", "--keep", "--output", str(out), "--at", ",".join(f"{t:g}" for t in chunk)]
        done = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True, encoding="utf-8", errors="replace")
        missing = [t for t in chunk if not (out / f"at-{t:g}s.png").exists()]
        if done.returncode or missing:
            sys.exit(f"HyperFrames failed ({len(missing)} frames missing):\n{done.stdout[-1500:]}{done.stderr[-1500:]}")
        return {t: out / f"at-{t:g}s.png" for t in chunk}

    files = {}
    with ThreadPoolExecutor(len(chunks)) as pool:
        for part in pool.map(run, enumerate(chunks)):
            files.update(part)
    return files


def cut_out(path, size=SIZE):
    """One transparent frame from the black and white pair."""
    pair = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    half = pair.shape[1] // 2
    black, white = pair[:, :half], pair[:, half:]
    alpha = np.clip(1 - (white - black).mean(axis=2) / 255, 0, 1)
    color = np.where(alpha[..., None] > 0.004, black / np.maximum(alpha[..., None], 0.004), 0)
    # Shrink with colour weighted by alpha, or transparent pixels darken the edges.
    layers = [Image.fromarray(a).resize((size, size), Image.LANCZOS)
              for a in (*np.moveaxis(np.clip(color, 0, 255) * alpha[..., None], 2, 0), alpha)]
    r, g, b, a = (np.asarray(x) for x in layers)
    a = np.clip(a, 0, 1)
    rgb = np.dstack([r, g, b]) / np.maximum(a[..., None], 0.004)
    out = np.dstack([np.clip(rgb, 0, 255), a * 255])
    out[a < 0.012] = 0
    return Image.fromarray(out.round().astype(np.uint8), "RGBA")


def sheet(names, target, columns, cell):
    all_scenes = scenes()
    picks = {n: [round(all_scenes[n][0] + k * all_scenes[n][1] / columns, 3) for k in range(columns)] for n in names}
    with tempfile.TemporaryDirectory() as folder:
        files = capture([t for ts in picks.values() for t in ts], folder)
        page = Image.new("RGB", (cell * columns * 2, cell * len(names)), "#faf7f5")
        page.paste(Image.new("RGB", (cell * columns, page.height), "#1c2229"), (cell * columns, 0))
        for row, name in enumerate(names):
            for col, t in enumerate(picks[name]):
                frame = cut_out(files[t]).resize((cell, cell), Image.LANCZOS)
                for side in (0, columns):
                    page.paste(frame, ((col + side) * cell, row * cell), frame)
    page.save(target)


def build(names):
    all_scenes = scenes()
    OUT.mkdir(parents=True, exist_ok=True)
    frames = {n: [round(all_scenes[n][0] + k / FPS, 3) for k in range(round(all_scenes[n][1] * FPS))] for n in names}
    stills = {n: round(all_scenes[n][0] + PLAYS[n][1], 3) for n in names}
    with tempfile.TemporaryDirectory() as folder:
        files = capture([t for ts in frames.values() for t in ts] + list(stills.values()), folder)

        def pack(name):
            if name == "portrait":
                target = OUT / "portrait.webp"
                cut_out(files[stills[name]], 160).save(target, quality=90, method=6)
                return name, 1, target.stat().st_size
            images = [cut_out(files[t]) for t in frames[name]]
            images[0].save(OUT / f"{name}.webp", save_all=True, append_images=images[1:], duration=1000 // FPS,
                           loop=PLAYS[name][0], quality=45, alpha_quality=60, method=6)
            cut_out(files[stills[name]]).save(OUT / f"{name}-still.webp", quality=85, method=6)
            return name, len(images), (OUT / f"{name}.webp").stat().st_size

        if "hello" in names:
            # The launch screen shows the pose the splash animation starts from.
            cut_out(files[frames["hello"][0]], 480).save(ROOT / "assets" / "splash-icon.png", optimize=True)

        with ThreadPoolExecutor(6) as pool:
            for name, count, size in pool.map(pack, names):
                print(f"{name:8} {count:3} frames  {size / 1024:5.0f} KB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Render the Lumi animations")
    parser.add_argument("scenes", nargs="*", help="scene names; default all")
    parser.add_argument("--sheet", help="write a contact sheet here instead of building")
    parser.add_argument("--columns", type=int, default=6, help="frames per scene on the sheet")
    parser.add_argument("--cell", type=int, default=200, help="frame size on the sheet")
    args = parser.parse_args()
    chosen = args.scenes or list(scenes())
    unknown = set(chosen) - set(PLAYS)
    if unknown:
        sys.exit(f"Unknown scene: {', '.join(sorted(unknown))}")
    os.environ.setdefault("NODE_OPTIONS", "--use-system-ca")
    if args.sheet:
        sheet(chosen, args.sheet, args.columns, args.cell)
    else:
        build(chosen)
