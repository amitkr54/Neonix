#!/usr/bin/env python3
"""Remove only the SVG-like (computer-drawn / placeholder) product pages.

These are the 40 catalog products whose main image is a simple, flat
computer-drawn preview (edge score below 11.5) rather than a photoreal
AI image. The 80 photoreal AI-image products are kept.

The list below is the audited result of that image check; it is kept
explicit so this cleanup is repeatable and does not depend on the
images being unchanged.

Usage:
    python tools/remove_svg_products.py --dry-run
    python tools/remove_svg_products.py
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# product page -> category page it should redirect to
REMOVED = {
    # Bedroom
    "dream-big-neon-sign.html": "bedroom-neon-signs.html",
    "gamer-zone-neon-sign.html": "bedroom-neon-signs.html",
    "good-night-neon-sign.html": "bedroom-neon-signs.html",
    "gym-neon-sign.html": "bedroom-neon-signs.html",
    "home-sweet-home-neon-sign.html": "bedroom-neon-signs.html",
    "kitchen-neon-sign.html": "bedroom-neon-signs.html",
    "love-heart-neon-sign.html": "bedroom-neon-signs.html",
    "music-room-neon-sign.html": "bedroom-neon-signs.html",
    "my-space-neon-sign.html": "bedroom-neon-signs.html",
    "stay-magical-neon-sign.html": "bedroom-neon-signs.html",
    "study-hard-neon-sign.html": "bedroom-neon-signs.html",
    "sweet-dreams-neon-sign.html": "bedroom-neon-signs.html",
    # Birthday
    "baby-shower-neon-sign.html": "birthday-neon-signs.html",
    "birthday-boy-neon-sign.html": "birthday-neon-signs.html",
    "birthday-cake-neon-sign.html": "birthday-neon-signs.html",
    "cheers-to-years-neon-sign.html": "birthday-neon-signs.html",
    "milestone-age-neon-sign.html": "birthday-neon-signs.html",
    # Business logo
    "boutique-name-neon-sign.html": "business-logo-neon-signs.html",
    "brand-tagline-neon-sign.html": "business-logo-neon-signs.html",
    "clinic-name-neon-sign.html": "business-logo-neon-signs.html",
    "coworking-logo-neon-sign.html": "business-logo-neon-signs.html",
    "gym-logo-neon-sign.html": "business-logo-neon-signs.html",
    "jewellery-neon-sign.html": "business-logo-neon-signs.html",
    "outdoor-shop-logo-neon-sign.html": "business-logo-neon-signs.html",
    "photo-studio-neon-sign.html": "business-logo-neon-signs.html",
    "reception-logo-neon-sign.html": "business-logo-neon-signs.html",
    "restaurant-logo-neon-sign.html": "business-logo-neon-signs.html",
    "round-logo-badge-neon-sign.html": "business-logo-neon-signs.html",
    "salon-reception-logo-neon-sign.html": "business-logo-neon-signs.html",
    # Gym
    "no-excuses-neon-sign.html": "gym-neon-signs.html",
    # Shop and bar
    "barber-shop-neon-sign.html": "shop-bar-neon-signs.html",
    "closed-open-neon-sign.html": "shop-bar-neon-signs.html",
    "gift-shop-neon-sign.html": "shop-bar-neon-signs.html",
    "liquor-bar-neon-sign.html": "shop-bar-neon-signs.html",
    "mobile-store-neon-sign.html": "shop-bar-neon-signs.html",
    "sale-neon-sign.html": "shop-bar-neon-signs.html",
    "shop-name-wall-neon-sign.html": "shop-bar-neon-signs.html",
    "welcome-neon-sign.html": "shop-bar-neon-signs.html",
    # Wedding
    "mr-and-mrs-neon-sign.html": "wedding-neon-signs-delhi.html",
    "sangeet-night-neon-sign.html": "wedding-neon-signs-delhi.html",
}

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


def main() -> int:
    dry = "--dry-run" in sys.argv
    print(f"SVG-like products: {len(REMOVED)}")
    removed_cards = clean_html(dry)
    print(f"pages with cards removed: {len(removed_cards)}")
    for name, count in sorted(removed_cards.items()):
        print(f"  {count:2} {name}")
    print(f"sitemap entries: {clean_sitemap(dry)}")
    print(f"redirects: {add_redirects(dry)}")
    if dry:
        print("dry run: no files changed")
        return 0
    for name in REMOVED:
        (ROOT / name).unlink()
    print(f"deleted {len(REMOVED)} product pages")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
