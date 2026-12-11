#!/usr/bin/env python3
"""
Build multi-colour versions of the Neonix line icons.

The source icons in images/logos/*.png are single-colour line art.  For each
icon listed in MULTI below we split the artwork into logical neon "tubes"
(connected components plus a few geometric splits) and paint each tube with a
fixed colour.  The result is written to:

  images/logos/multi/<name>.png          composite preview
  js/icons-data.js                       embedded data for the designer

The composite keeps every colour as an exact flat RGB value.  The designer
splits it into per-colour layers in the browser so every colour gets its own
neon glow, and the factory export can produce one NEON layer per colour.

Run from the project root:

  python tools/make_multicolour_icons.py
"""

from __future__ import annotations

import base64
import json
from collections import deque
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "images" / "logos"
OUT = SRC / "multi"
DATA_JS = ROOT / "js" / "icons-data.js"

# The same ten neon colours used by the designer (js/config.js).
WHITE = "#FDFFFF"
PINK = "#E80A80"
GREEN = "#029A47"
BLUE = "#0000FF"
PURPLE = "#835098"
ORANGE = "#EF7A1E"
LIGHT_BLUE = "#63C0D3"
WARM_WHITE = "#EFE0CA"
RED = "#E31E23"
YELLOW = "#FFEE01"


# ---------------------------------------------------------------------------
# Colour plans
#
# components: colour by connected-component index (largest component = 0).
# regions:    geometric splits applied only to the listed components.  The
#             coordinates passed to each rule are normalised to that group's
#             bounding box, so the same plan works for 500x500 icons and wide
#             combo boards.
#
# A component not listed in a region keeps its component colour.  This is what
# keeps the beer highlights, milkshake stripe and cake flame from being
# overwritten by a broad horizontal split.
# ---------------------------------------------------------------------------


def box(x0: float, y0: float, x1: float, y1: float):
    return lambda x, y: x0 <= x <= x1 and y0 <= y <= y1


def circle(cx: float, cy: float, r: float):
    return lambda x, y: (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def above(threshold: float):
    return lambda x, y: y >= threshold


def below(threshold: float):
    return lambda x, y: y < threshold


MULTI = {
    # ---- individual food / cafe icons -------------------------------------
    "pizza": {
        "base": ORANGE,
        "components": {1: RED, 2: RED, 3: RED},
    },
    "beer": {
        "base": ORANGE,
        "components": {1: YELLOW, 2: YELLOW},
        "regions": [
            {"components": [0], "rules": [(below(0.23), WARM_WHITE)]},
        ],
    },
    "wine": {
        "base": PINK,
        "components": {1: WARM_WHITE},
    },
    "cocktail": {
        "base": LIGHT_BLUE,
        "regions": [
            {"components": [0], "rules": [(circle(0.57, 0.39, 0.06), GREEN)]},
        ],
    },
    "coffee": {
        "base": ORANGE,
        "components": {1: ORANGE, 2: WARM_WHITE, 3: WARM_WHITE},
    },
    "cake": {
        "base": PINK,
        "components": {1: YELLOW},
        "regions": [
            {
                "components": [0],
                "rules": [
                    (below(0.22), WARM_WHITE),
                    (box(0.43, 0, 0.57, 0.45), WARM_WHITE),
                ],
            },
        ],
    },
    "chai": {
        "base": ORANGE,
        "components": {1: WARM_WHITE, 2: WARM_WHITE},
    },
    "momo": {
        "base": WARM_WHITE,
        "components": {1: ORANGE, 2: ORANGE},
    },
    "ice-cream": {
        "base": PINK,
        "components": {1: YELLOW},
    },
    "ice-cream-cone": {
        "base": YELLOW,
        "regions": [
            {
                "components": [0],
                "rules": [(below(0.46), YELLOW), (above(0.46), PINK)],
            },
        ],
    },
    "milkshake": {
        "base": LIGHT_BLUE,
        "components": {1: PINK},
        "regions": [
            {
                "components": [0],
                "rules": [
                    (below(0.28), LIGHT_BLUE),
                    (lambda x, y: 0.28 <= y < 0.43, PINK),
                    (above(0.43), LIGHT_BLUE),
                ],
            },
        ],
    },
    "salad": {
        "base": LIGHT_BLUE,
        "components": {1: GREEN, 2: RED, 3: YELLOW},
    },
    "sub": {
        "base": ORANGE,
        "components": {1: GREEN, 2: RED, 3: YELLOW},
    },
    "fork-knife": {
        "base": YELLOW,
        "components": {0: ORANGE},
    },
    # ---- other useful two-tone icons --------------------------------------
    "diya": {
        "base": ORANGE,
        "components": {1: YELLOW},
    },
    "om": {
        "base": ORANGE,
        "components": {1: YELLOW, 2: YELLOW},
    },
    "camera": {
        "base": ORANGE,
        "components": {1: LIGHT_BLUE},
    },
    # ---- joined food boards ----------------------------------------------
    "combo-pizza-beer": {
        "base": ORANGE,
        "components": {0: ORANGE, 1: ORANGE, 2: RED, 3: RED, 4: YELLOW, 5: YELLOW, 6: RED},
        "regions": [
            {"components": [0], "rules": [(below(0.23), WARM_WHITE)]},
        ],
    },
    "combo-burger-fries": {
        "base": ORANGE,
        "components": {1: ORANGE, 2: ORANGE, 3: GREEN, 4: ORANGE, 5: YELLOW, 6: YELLOW, 7: YELLOW},
        "regions": [
            {
                "components": [0],
                "rules": [(below(0.53), YELLOW), (above(0.53), ORANGE)],
            },
        ],
    },
    "combo-burger-shake": {
        "base": ORANGE,
        "components": {1: ORANGE, 2: ORANGE, 3: GREEN, 4: PINK, 5: YELLOW, 6: YELLOW, 7: YELLOW},
        "regions": [
            {
                "components": [0],
                "rules": [
                    (below(0.28), LIGHT_BLUE),
                    (lambda x, y: 0.28 <= y < 0.43, PINK),
                    (above(0.43), LIGHT_BLUE),
                ],
            },
        ],
    },
    "combo-fast-food": {
        "base": ORANGE,
        "components": {2: ORANGE, 3: ORANGE, 4: GREEN, 5: ORANGE, 6: PINK, 7: YELLOW, 8: YELLOW, 9: YELLOW},
        "regions": [
            {
                "components": [0],
                "rules": [(below(0.53), YELLOW), (above(0.53), ORANGE)],
            },
            {
                "components": [1],
                "rules": [
                    (below(0.28), LIGHT_BLUE),
                    (lambda x, y: 0.28 <= y < 0.43, PINK),
                    (above(0.43), LIGHT_BLUE),
                ],
            },
        ],
    },
    "combo-cafe-sweets": {
        "base": ORANGE,
        "components": {1: PINK, 2: ORANGE, 3: ORANGE, 4: YELLOW, 5: WARM_WHITE, 6: WARM_WHITE},
        "regions": [
            {
                "components": [0],
                "rules": [(below(0.46), YELLOW), (above(0.46), PINK)],
            },
            {
                "components": [1],
                "rules": [
                    (below(0.22), WARM_WHITE),
                    (box(0.43, 0, 0.57, 0.45), WARM_WHITE),
                ],
            },
        ],
    },
    "combo-bar-trio": {
        "base": ORANGE,
        "components": {0: ORANGE, 1: LIGHT_BLUE, 2: PINK, 3: WARM_WHITE, 4: YELLOW, 5: YELLOW, 6: LIGHT_BLUE},
        "regions": [
            {"components": [0], "rules": [(below(0.23), WARM_WHITE)]},
            {"components": [1], "rules": [(circle(0.57, 0.39, 0.06), GREEN)]},
        ],
    },
    "combo-lunch": {
        "base": ORANGE,
        "components": {
            0: ORANGE, 2: LIGHT_BLUE, 3: YELLOW, 4: RED, 5: GREEN,
            6: PINK, 7: GREEN, 8: RED, 9: YELLOW,
        },
        "regions": [
            {
                "components": [1],
                "rules": [
                    (below(0.28), LIGHT_BLUE),
                    (lambda x, y: 0.28 <= y < 0.43, PINK),
                    (above(0.43), LIGHT_BLUE),
                ],
            },
        ],
    },
    "combo-icecream-shake": {
        "base": ORANGE,
        "components": {2: PINK},
        "regions": [
            {
                "components": [0],
                "rules": [(below(0.46), YELLOW), (above(0.46), PINK)],
            },
            {
                "components": [1],
                "rules": [
                    (below(0.28), LIGHT_BLUE),
                    (lambda x, y: 0.28 <= y < 0.43, PINK),
                    (above(0.43), LIGHT_BLUE),
                ],
            },
        ],
    },
    "combo-chai-momo": {
        "base": WARM_WHITE,
        "components": {1: ORANGE, 2: ORANGE, 3: ORANGE, 4: WARM_WHITE, 5: WARM_WHITE},
    },
    "combo-coffee-cake": {
        "base": ORANGE,
        "components": {0: PINK, 1: ORANGE, 2: ORANGE, 3: YELLOW, 4: WARM_WHITE, 5: WARM_WHITE},
        "regions": [
            {
                "components": [0],
                "rules": [
                    (below(0.22), WARM_WHITE),
                    (box(0.43, 0, 0.57, 0.45), WARM_WHITE),
                ],
            },
        ],
    },
    "combo-sub-salad": {
        "base": ORANGE,
        "components": {
            0: ORANGE, 1: LIGHT_BLUE, 2: GREEN, 3: YELLOW, 4: RED,
            5: GREEN, 6: RED, 7: YELLOW,
        },
    },
}


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16)


def label_components(img: Image.Image):
    """Return (labels, components) for alpha-connected components, largest first."""
    w, h = img.size
    alpha = img.getchannel("A").load()
    seen = bytearray(w * h)
    comps: list[list[int]] = []
    for y in range(h):
        row = y * w
        for x in range(w):
            i = row + x
            if seen[i] or alpha[x, y] <= 16:
                continue
            q = deque([i])
            seen[i] = 1
            pts: list[int] = []
            while q:
                p = q.popleft()
                pts.append(p)
                px, py = p % w, p // w
                for nx, ny in ((px - 1, py), (px + 1, py), (px, py - 1), (px, py + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not seen[ni] and alpha[nx, ny] > 16:
                            seen[ni] = 1
                            q.append(ni)
            if len(pts) >= 30:
                comps.append(pts)
    comps.sort(key=len, reverse=True)
    labels = [-1] * (w * h)
    for idx, pts in enumerate(comps):
        for p in pts:
            labels[p] = idx
    return labels, comps


def group_bbox(comps: list[list[int]], indices: list[int], w: int) -> tuple[float, float, float, float]:
    xs: list[int] = []
    ys: list[int] = []
    for idx in indices:
        for p in comps[idx]:
            xs.append(p % w)
            ys.append(p // w)
    return min(xs), min(ys), max(xs), max(ys)


def paint_icon(name: str, plan: dict) -> tuple[Image.Image, list[tuple[int, int, int]]]:
    src_path = SRC / f"{name}.png"
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    labels, comps = label_components(img)
    src_px = img.load()
    base = hex_rgb(plan["base"])
    comp_colors = {int(k): hex_rgb(v) for k, v in plan.get("components", {}).items()}

    # Build region lookups once: component index -> [(bbox, rules), ...].
    region_map: dict[int, list[tuple[tuple[float, float, float, float], list]]] = {}
    for region in plan.get("regions", []):
        indices = [int(i) for i in region["components"]]
        bbox = group_bbox(comps, indices, w)
        rules = [(pred, hex_rgb(col)) for pred, col in region["rules"]]
        for idx in indices:
            region_map.setdefault(idx, []).append((bbox, rules))

    assigned: list[tuple[int, int, int]] = [(0, 0, 0)] * (w * h)
    used: set[tuple[int, int, int]] = set()
    for y in range(h):
        row = y * w
        for x in range(w):
            i = row + x
            a = src_px[x, y][3]
            if a == 0:
                continue
            lab = labels[i]
            col = comp_colors.get(lab, base)
            for bbox, rules in region_map.get(lab, []):
                x0, y0, x1, y1 = bbox
                nx = (x - x0) / max(1, x1 - x0)
                ny = (y - y0) / max(1, y1 - y0)
                for pred, rule_col in rules:
                    if pred(nx, ny):
                        col = rule_col
            assigned[i] = col
            used.add(col)

    # Composite: original alpha + assigned RGB.
    composite = Image.new("RGBA", (w, h))
    cp = composite.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            i = row + x
            a = src_px[x, y][3]
            if a:
                r, g, b = assigned[i]
                cp[x, y] = (r, g, b, a)

    print(f"  {name}: {len(comps)} components, {len(used)} colours")
    return composite, sorted(used)


def data_uri(img: Image.Image) -> str:
    buf = BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


PRESET_MULTI = {"fries", "burger", "soda"}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    all_files = sorted(p.stem for p in SRC.glob("*.png"))
    white: dict[str, str] = {}
    multi: dict[str, dict] = {}

    for name in all_files:
        if name in MULTI:
            composite, colours = paint_icon(name, MULTI[name])
            composite.save(OUT / f"{name}.png", optimize=True)
            multi[f"{name}.png"] = {
                "src": data_uri(composite),
                "colors": ["#%02X%02X%02X" % c for c in colours],
            }
        elif name in PRESET_MULTI and (OUT / f"{name}.png").exists():
            composite = Image.open(OUT / f"{name}.png").convert("RGBA")
            px = composite.getdata()
            colours = sorted({(r, g, b) for (r, g, b, a) in px if a > 0})
            multi[f"{name}.png"] = {
                "src": data_uri(composite),
                "colors": ["#%02X%02X%02X" % c for c in colours],
            }
        else:
            white[f"{name}.png"] = data_uri(Image.open(SRC / f"{name}.png").convert("RGBA"))

    js = (
        "/* Icons embedded as data so canvas export also works when the site is opened from a folder (file://). */\n"
        "/* Generated by tools/make_multicolour_icons.py. Do not edit by hand. */\n"
        "window.NEONIX_ICON_DATA = "
        + json.dumps(white, separators=(",", ":"))
        + ";\nwindow.NEONIX_ICON_MULTI = "
        + json.dumps(multi, separators=(",", ":"))
        + ";\n"
    )
    DATA_JS.write_text(js, encoding="utf-8")
    print(f"\nWrote {DATA_JS} ({DATA_JS.stat().st_size / 1024 / 1024:.2f} MB)")
    print(f"Multi-colour icons: {len(multi)} / {len(all_files)}")


if __name__ == "__main__":
    main()
