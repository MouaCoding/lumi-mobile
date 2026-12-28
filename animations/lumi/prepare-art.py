"""Cuts Lumi out of images/lumi.png for the HyperFrames rig.

    python animations/lumi/prepare-art.py

Writes to animations/lumi/assets/:
  body.png                 Lumi's body, transparent background, face painted out
  eye-left.png, eye-right.png   the two eyes, so the rig can move and blink them

Needs numpy and Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).parent
SRC = HERE.parents[1] / "images" / "lumi.png"
OUT = HERE / "assets"
CROP = (260, 430, 1080, 1320)  # left, top, right, bottom around the body
CENTER = (690.0, 950.0)
TIP_ANGLE = 296.4  # direction of the curl from CENTER, degrees clockwise from the right
# Face parts to paint out: center x, center y, radius x, radius y
EYES = {"left": (463, 870.5, 60, 66), "right": (793, 925.5, 70, 70.5)}
MOUTH = (602, 957, 50, 30)


def outline(lum: np.ndarray) -> np.ndarray:
    """Distance from CENTER to the outer side of the white rim, per angle.

    Follows the strongest bright-to-dark edge around the body. Jumping from one
    angle to the next costs points, so the path skips sparkles and highlights.
    """
    n = 1440
    radii = np.arange(300, 600, 1.0)
    angles = 2 * np.pi * np.arange(n) / n
    xs = CENTER[0] + np.cos(angles)[:, None] * radii
    ys = CENTER[1] + np.sin(angles)[:, None] * radii
    ray = lum[ys.round().astype(int), xs.round().astype(int)]
    kernel = np.ones(5) / 5
    ray = np.apply_along_axis(lambda r: np.convolve(r, kernel, mode="same"), 1, ray)
    inside, outside = np.roll(ray, 5, 1), np.roll(ray, -9, 1)
    score = (inside - outside) * (inside > 0.9)
    score[:, :10] = score[:, -10:] = -1

    jump = 10
    order = np.concatenate([np.arange(n), np.arange(n)])  # twice round closes the loop
    total = score[0].copy()
    back = np.zeros((len(order), len(radii)), int)
    for step in range(1, len(order)):
        options = np.full((2 * jump + 1, len(radii)), -np.inf)
        for k in range(-jump, jump + 1):
            lo, hi = max(0, -k), min(len(radii), len(radii) - k)
            options[k + jump, lo:hi] = total[lo + k:hi + k] - 0.035 * abs(k)
        best = options.argmax(axis=0)
        back[step] = np.arange(len(radii)) + best - jump
        total = options[best, np.arange(len(radii))] + score[order[step]]
    at = int(total.argmax())
    path = np.zeros(len(order), int)
    for step in range(len(order) - 1, -1, -1):
        path[step] = at
        at = back[step][at]
    half = n // 2
    found = np.roll(radii[path[half:half + n]], half)


    def smooth(width):
        kernel = np.hanning(width)
        padded = np.concatenate([found[-80:], found, found[:80]])
        return np.convolve(padded, kernel / kernel.sum(), mode="same")[80:-80]

    # Smooth the rim generously, but keep the tip's tight curve.
    from_tip = np.abs((np.degrees(angles) - TIP_ANGLE + 180) % 360 - 180)
    keep = np.clip((26 - from_tip) / 10, 0, 1)
    return keep * smooth(13) + (1 - keep) * smooth(61)


def fill(rgb: np.ndarray, hole: np.ndarray) -> np.ndarray:
    """Fills a hole smoothly from its edges (coarse-to-fine diffusion)."""
    ys, xs = np.where(hole)
    pad = 24
    y0, y1, x0, x1 = ys.min() - pad, ys.max() + pad, xs.min() - pad, xs.max() + pad
    part, mask = rgb[y0:y1, x0:x1].copy(), hole[y0:y1, x0:x1]
    part[mask] = part[~mask].mean(axis=0)
    for step in (16, 8, 4, 2, 1):
        for _ in range(400):
            avg = (np.roll(part, step, 0) + np.roll(part, -step, 0)
                   + np.roll(part, step, 1) + np.roll(part, -step, 1)) / 4
            part[mask] = avg[mask]
    out = rgb.copy()
    out[y0:y1, x0:x1] = part
    return out


def ellipse(shape, cx, cy, rx, ry, soft=0.0):
    y, x = np.mgrid[: shape[0], : shape[1]]
    d = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
    if not soft:
        return d <= 1
    return np.clip((1 - d) * min(rx, ry) / soft + 0.5, 0, 1)


def main():
    OUT.mkdir(exist_ok=True)
    rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(np.float32) / 255
    lum = rgb.min(axis=2)

    edge = outline(lum)
    y, x = np.mgrid[: rgb.shape[0], : rgb.shape[1]]
    dx, dy = x - CENTER[0], y - CENTER[1]
    angle = (np.arctan2(dy, dx) / (2 * np.pi) * len(edge)) % len(edge)
    limit = np.interp(angle.ravel(), np.arange(len(edge) + 1), np.append(edge, edge[0])).reshape(angle.shape)
    alpha = np.clip((limit - np.hypot(dx, dy)) / 3 + 0.5, 0, 1)

    for side, (cx, cy, rx, ry) in EYES.items():
        m = 6
        box = (int(cx - rx - m), int(cy - ry - m), int(cx + rx + m), int(cy + ry + m))
        a = ellipse(rgb.shape, cx, cy, rx, ry, soft=2.5)
        eye = np.dstack([rgb, a])[box[1]:box[3], box[0]:box[2]]
        Image.fromarray((eye * 255).round().astype(np.uint8), "RGBA").save(OUT / f"eye-{side}.png")
        print(f"eye-{side}: left {box[0] - CROP[0]} top {box[1] - CROP[1]} size {box[2] - box[0]}x{box[3] - box[1]}")

    hole = np.zeros(alpha.shape, bool)
    for cx, cy, rx, ry in (*EYES.values(), MOUTH):
        hole |= ellipse(rgb.shape, cx, cy, rx + 9, ry + 9)
    body = rgb
    for cx, cy, rx, ry in (*EYES.values(), MOUTH):
        body = fill(body, ellipse(rgb.shape, cx, cy, rx + 9, ry + 9))

    # The painted grain costs file size and can't be seen at phone sizes.
    img = Image.fromarray((body * 255).round().astype(np.uint8), "RGB").filter(ImageFilter.GaussianBlur(1.6))
    img.putalpha(Image.fromarray((alpha * 255).round().astype(np.uint8), "L"))
    img = img.crop(CROP)
    img.save(OUT / "body.png")
    print("body", img.size)


if __name__ == "__main__":
    main()
