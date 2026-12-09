#!/usr/bin/env python3
"""Remove products whose AI image shows neon that cannot be made physically.

Faces, hands, flowing hair, shaded fills and deity portraits are far
finer than neon tube can bend. Pages, cards, sitemap entries and images are
removed and old URLs are 301-redirected to the category page.

Usage:
    python tools/remove_unbuildable_products.py --dry-run
    python tools/remove_unbuildable_products.py
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# product page -> category page it should redirect to
REMOVED = {
    # Salon: faces, hands and flowing hair cannot be bent in neon tube
    "beauty-starts-here-neon-sign.html": "salon-neon-signs.html",
    "nail-studio-neon-sign.html": "salon-neon-signs.html",
    "hair-studio-neon-sign.html": "salon-neon-signs.html",
    "hair-and-beauty-neon-sign.html": "salon-neon-signs.html",
    # Gym: muscular torso with face detail
    "fitness-club-neon-sign.html": "gym-neon-signs.html",
    # Restaurant and cafe: shaded / filled artwork
    "chai-and-momo-neon-sign.html": "restaurant-neon-signs.html",
    # Spiritual: deity faces, jewellery and beads are far too fine for tube
    "ganesha-glow-neon-sign.html": "spiritual-neon-signs.html",
    "jai-hanuman-neon-sign.html": "spiritual-neon-signs.html",
    "maa-durga-neon-sign.html": "spiritual-neon-signs.html",
    "mahadev-meditation-neon-sign.html": "spiritual-neon-signs.html",
    "radha-krishna-neon-sign.html": "spiritual-neon-signs.html",
    "sai-baba-neon-sign.html": "spiritual-neon-signs.html",
}

# Images used only by the removed products (deleted with them)
ORPHAN_IMAGES = [
    "images/catalog/salon/beauty-starts-here-neon-sign.jpg",
    "images/catalog/salon/nail-studio-neon-sign.jpg",
    "images/catalog/salon/hair-studio-neon-sign.jpg",
    "images/catalog/salon/hair-and-beauty-neon-sign.jpg",
    "images/catalog/gym/fitness-club-neon-sign.jpg",
    "images/catalog/cafe/chai-and-momo-neon-sign.jpg",
    "images/spiritual/ganesha-living-room.jpg",
    "images/spiritual/hanuman-devotional-wall.jpg",
    "images/spiritual/maa-durga-neon.jpg",
    "images/spiritual/meditating-shiva-puja-room.jpg",
    "images/spiritual/radha-krishna-neon.jpg",
    "images/spiritual/sai-baba-neon.jpg",
]

# The Spiritual page hero used the Ganesha photo; use the Om Namah Shivaya
# lettering photo instead (lettering and symbol only, buildable).
OLD_HERO = "images/spiritual/ganesha-living-room.jpg"
NEW_HERO = "images/spiritual/om-namah-shivaya-meditation.jpg"

CARD_RE = re.compile(r'\s*<article class="sp-card">.*?</article>', re.S)
RELATED_RE = re.compile(r'\s*<section class="sp-related">.*?</section>', re.S)
COLLECTION_RE = re.compile(r'\s*<section id="([a-z]+-collection)">.*?</section>', re.S)


def page_has_removed_href(block: str, names: list[str]) -> bool:
    return any(f'href="{name}"' in block for name in names)


def clean_html(dry: bool) -> dict[str, int]:
    names = sorted(REMOVED)
    removed_cards: dict[str, int] = {}

    for p in ROOT.glob("*.html"):
        if p.name in REMOVED:
            continue
        text = p.read_text(encoding="utf-8")
        original = text
        count = 0

        def strip_card(m: re.Match[str]) -> str:
            nonlocal count
            if page_has_removed_href(m.group(0), names):
                count += 1
                return ""
            return m.group(0)

        text = CARD_RE.sub(strip_card, text)

        # Drop a "More ... designs" section if every card in it was removed.
        def strip_related(m: re.Match[str]) -> str:
            block = m.group(0)
            return "" if '<article class="sp-card">' not in block else block

        text = RELATED_RE.sub(strip_related, text)

        # Safety: if a category collection becomes empty, remove it and its
        # "Explore designs" hero link.
        empty_collections: list[str] = []

        def strip_collection(m: re.Match[str]) -> str:
            block = m.group(0)
            if '<article class="sp-card">' in block:
                return block
            anchor = re.search(r'<section id="([a-z]+-collection)">', block)
            if anchor:
                empty_collections.append(anchor.group(1))
            return ""

        text = COLLECTION_RE.sub(strip_collection, text)
        for collection_id in empty_collections:
            hero = (
                f'<a class="sp-btn primary" href="#{collection_id}">'
                "Explore designs</a>"
            )
            text = text.replace(hero, "", 1)

        if text != original:
            removed_cards[p.name] = count
            if not dry:
                p.write_text(text, encoding="utf-8", newline="")

    return removed_cards


def clean_sitemap(dry: bool) -> int:
    p = ROOT / "sitemap.xml"
    text = p.read_text(encoding="utf-8")
    removed = 0

    def repl(m: re.Match[str]) -> str:
        nonlocal removed
        block = m.group(0)
        if any(f"/{name}" in block for name in REMOVED):
            removed += 1
            return ""
        return block

    new = re.sub(r"<url>.*?</url>\s*", repl, text, flags=re.S)
    if not dry and new != text:
        p.write_text(new, encoding="utf-8", newline="")
    return removed


def add_redirects(dry: bool) -> int:
    p = ROOT / "_redirects"
    lines = p.read_text(encoding="utf-8").splitlines() if p.exists() else []
    existing = set(lines)
    added = 0
    for name, cat in sorted(REMOVED.items()):
        stem = name[:-5]
        for path in (f"/{name}", f"/{stem}"):
            line = f"{path} /{cat} 301"
            if line not in existing:
                lines.append(line)
                existing.add(line)
                added += 1
    if not dry:
        p.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="")
    return added


def swap_hero(dry: bool) -> int:
    n = 0
    for p in list(ROOT.glob("*.html")) + list(ROOT.glob("css/*.css")):
        text = p.read_text(encoding="utf-8")
        new = text.replace(OLD_HERO, NEW_HERO)
        if new != text:
            n += 1
            if not dry:
                p.write_text(new, encoding="utf-8", newline="")
    return n


def main() -> int:
    dry = "--dry-run" in sys.argv
    print(f"Products to remove: {len(REMOVED)}")
    removed_cards = clean_html(dry)
    print(f"pages with cards removed: {len(removed_cards)}")
    for name, count in sorted(removed_cards.items()):
        print(f"  {count:2} {name}")
    print(f"sitemap entries: {clean_sitemap(dry)}")
    print(f"redirects: {add_redirects(dry)}")
    print(f"files where Ganesha hero was swapped: {swap_hero(dry)}")
    if dry:
        print("dry run: no files changed")
        return 0
    for name in REMOVED:
        (ROOT / name).unlink()
    print(f"deleted {len(REMOVED)} product pages")
    gone = 0
    for rel in ORPHAN_IMAGES:
        f = ROOT / rel
        if f.exists():
            f.unlink()
            gone += 1
    print(f"deleted {gone} unused images")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
