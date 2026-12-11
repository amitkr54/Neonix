"""Generate size-only (-small.jpg, -large.jpg) previews for all catalog products.

Preserves each product's original colours while scaling the neon sign on its
background wall so Small / Medium / Large buttons update the sign size live.
"""
from __future__ import annotations

import pathlib
import re
import numpy as np
import cv2
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent


def blur(a: np.ndarray, s: float) -> np.ndarray:
    return cv2.GaussianBlur(a, (0, 0), s)


def ss(a: float, b: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def detect_sign_box(src: np.ndarray) -> tuple[int, int, int, int]:
    H, W, _ = src.shape
    V = src.max(-1)
    mn = src.min(-1)
    S = (V - mn) / (V + 1e-6)
    sharp = V - blur(V, 8)
    thin_tube = (V > 0.80) & (sharp > 0.055) & ((S > 0.22) | (mn > 0.75))
    bw = cv2.dilate(thin_tube.astype(np.uint8), np.ones((13, 13), np.uint8))
    num, _, stats, centroids = cv2.connectedComponentsWithStats(bw)
    if num <= 1:
        return int(W * 0.15), int(H * 0.15), int(W * 0.85), int(H * 0.65)

    cand = []
    for i in range(1, num):
        x, y, w, h, area = stats[i]
        cx, cy = centroids[i]
        if area < 40 or cy > H * 0.72 or (y + h) < H * 0.06:
            continue
        if (x < W * 0.12 or x + w > W * 0.92) and w < W * 0.12:
            continue
        dist2 = ((cx - W * 0.5) / W) ** 2 + ((cy - H * 0.40) / H) ** 2
        score = area / (1.0 + 8.0 * dist2)
        cand.append((score, area, int(x), int(y), int(x + w), int(y + h)))

    if not cand:
        return int(W * 0.15), int(H * 0.15), int(W * 0.85), int(H * 0.65)

    cand.sort(reverse=True)
    _, _, ax0, ay0, ax1, ay1 = cand[0]
    sel = [(ax0, ay0, ax1, ay1)]
    changed = True
    while changed:
        changed = False
        cx0 = min(b[0] for b in sel)
        cy0 = min(b[1] for b in sel)
        cx1 = max(b[2] for b in sel)
        cy1 = max(b[3] for b in sel)
        for item in cand[1:]:
            _, _, bx0, by0, bx1, by1 = item
            box = (bx0, by0, bx1, by1)
            if box in sel:
                continue
            if (
                bx1 >= cx0 - W * 0.18
                and bx0 <= cx1 + W * 0.18
                and by1 >= cy0 - H * 0.18
                and by0 <= cy1 + H * 0.18
            ):
                sel.append(box)
                changed = True

    x0 = max(0, min(b[0] for b in sel) - 20)
    y0 = max(0, min(b[1] for b in sel) - 20)
    x1 = min(W, max(b[2] for b in sel) + 20)
    y1 = min(H, max(b[3] for b in sel) + 20)
    return x0, y0, x1, y1


def generate_for_image(src_path: pathlib.Path) -> None:
    src = np.asarray(Image.open(src_path).convert("RGB")).astype(np.float32) / 255.0
    H, W, _ = src.shape
    x0, y0, x1, y1 = detect_sign_box(src)

    V = src.max(-1)
    mn = src.min(-1)
    S = (V - mn) / (V + 1e-6)
    sharp = V - blur(V, 8)

    yy, xx = np.mgrid[0:H, 0:W]
    px, py = 0.06 * (x1 - x0), 0.06 * (y1 - y0)
    d = np.minimum(
        np.minimum(xx - (x0 - px), (x1 + px) - xx),
        np.minimum(yy - (y0 - py), (y1 + py) - yy),
    )
    reg = ss(0, 1, np.clip(d / 24, 0, 1))

    pop = ss(0.02, 0.08, V - blur(V, 16))
    tube = ss(0.66, 0.85, V) * ss(0.26, 0.48, S) * pop * reg
    near = ss(0.02, 0.25, blur(tube, 5))
    core = ss(0.88, 0.97, mn) * ss(0.85, 0.96, V) * near * reg
    w_tube = ss(0.84, 0.95, V) * ss(0.045, 0.13, sharp) * reg
    M = np.clip(np.maximum(np.maximum(tube, core), w_tube), 0, 1)
    M = np.clip(blur(M, 0.7) * 1.15, 0, 1)
    halo = np.clip(blur(M, 9) * 1.5 + blur(M, 26) * 0.9, 0, 1) * reg

    sign_w = max(1, x1 - x0)
    sign_h = max(1, y1 - y0)
    mask = cv2.dilate(
        (halo > 0.03).astype(np.uint8) * 255, np.ones((15, 15), np.uint8)
    ).astype(np.uint8)
    orig8 = (src * 255).astype(np.uint8)
    sm = cv2.resize(orig8, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    m4 = cv2.resize(mask, (W // 4, H // 4), interpolation=cv2.INTER_NEAREST)
    fill = cv2.inpaint(sm, m4, 5, cv2.INPAINT_TELEA)
    fill = blur(fill, 5)
    fill = cv2.resize(fill, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    soft = blur(mask.astype(np.float32) / 255, 6)[..., None]
    clean = orig8.astype(np.float32) * (1 - soft) + fill * soft

    AX, AY = (x0 + x1) / 2, (y0 + y1) / 2
    big = min(1.22, 0.94 * W / sign_w, 0.94 * H / sign_h * 1.2)
    big = max(big, 1.1)
    layer = (orig8.astype(np.float32) - clean) * (soft > 0.02)
    for name, s in [("small", 0.72), ("large", big)]:
        M_ = np.array([[s, 0, AX - s * AX], [0, s, AY - s * AY]], np.float32)
        lay = cv2.warpAffine(
            layer, M_, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0
        )
        out_path = src_path.with_name(f"{src_path.stem}-{name}{src_path.suffix}")
        Image.fromarray(np.clip(clean + lay, 0, 255).astype(np.uint8)).save(
            out_path, quality=84, optimize=True
        )


def main() -> None:
    seen: set[pathlib.Path] = set()
    for page in sorted(ROOT.glob("*-neon-sign.html")):
        txt = page.read_text(encoding="utf-8")
        if "product-ui.css" not in txt:
            continue
        m = re.search(r'<img[^>]*class="[^"]*pdp-main-img[^"]*"[^>]*src="([^"]+)"', txt) or re.search(
            r'<img[^>]*src="([^"]+)"[^>]*class="[^"]*pdp-main-img[^"]*"', txt
        )
        if not m:
            continue
        rel = m.group(1).split("?")[0]
        img_path = ROOT / rel
        if img_path.name == "sweet-dreams-neon-sign.jpg":
            continue
        if img_path.exists():
            seen.add(img_path)

    targets = sorted(seen)
    print(f"Generating size previews for {len(targets)} products...")
    for idx, img_path in enumerate(targets, 1):
        generate_for_image(img_path)
        if idx % 15 == 0 or idx == len(targets):
            print(f"  [{idx}/{len(targets)}] {img_path.name}")


if __name__ == "__main__":
    main()
