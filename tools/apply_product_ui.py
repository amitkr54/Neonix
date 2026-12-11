#!/usr/bin/env python3
"""Apply the approved product-page UI to all catalog product pages.

Reads the existing static product markup (title, image, size prices, colour
options, benefit list, disclaimers, related links) and regenerates the main
content in the new gallery / picker / trust-strip layout. Existing URLs,
metadata, structured data, cart hooks and WhatsApp numbers stay intact.

Usage:
    python tools/apply_product_ui.py --dry-run
    python tools/apply_product_ui.py
"""
from __future__ import annotations

import html
import re
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VERSION = "2.1.3"
SKIP = {"custom-neon-package.html"}

CATEGORY_SHORT = {
    "wedding-neon-signs-delhi.html": "Wedding",
    "restaurant-neon-signs.html": "Restaurant",
    "salon-neon-signs.html": "Salon",
    "gym-neon-signs.html": "Gym",
    "birthday-neon-signs.html": "Birthday",
    "bedroom-neon-signs.html": "Bedroom",
    "name-neon-signs.html": "Name",
    "spiritual-neon-signs.html": "Spiritual",
}

DEFAULT_POINTS = [
    "Indoor 12V LED neon with acrylic backing",
    "Power adapter and wall mounting studs included",
    "Free digital mockup approval before fabrication",
    "24-month manufacturer warranty on indoor signs",
    "Made to order with delivery across Delhi NCR",
]

PERK_ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M8 14a6 6 0 1 1 8 0c-.8.8-1.3 1.8-1.5 3h-5c-.2-1.2-.7-2.2-1.5-3Z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7V3M15 7V3M6 7h12v6a6 6 0 0 1-12 0V7ZM12 19v3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="m8 11 3 3 5-6M8 21h8"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>',
]

HOW_ICONS = [
    '<svg class="pdp-how-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6"/><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/></svg>',
    '<svg class="pdp-how-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.5 5.5 3 3M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z"/></svg>',
    '<svg class="pdp-how-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.4 2.4 4.6-5"/></svg>',
    '<svg class="pdp-how-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg>',
]

HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>'
WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 0 5.4 0 12c0 2.1.6 4.2 1.6 6L0 24l6.2-1.6A12 12 0 0 0 12 24c6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.5zM12 21.8c-1.8 0-3.6-.5-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9A9.7 9.7 0 0 1 21.8 12c0 5.4-4.4 9.8-9.8 9.8zm5.4-7.3c-.3-.1-1.7-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.4-.5.3-.5v-.5c-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.4.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.3z"/></svg>'
PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.5 5.5 3 3M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z"/></svg>'
ARROW = '<svg class="pdp-cta-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>'
HOME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z"/></svg>'
SHOP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>'
MORE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>'


def esc(value: str) -> str:
    return html.escape(html.unescape(str(value or "")), quote=True)


def text_only(value: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", value or ""))).strip()


def attr(attrs: str, name: str, fallback: str = "") -> str:
    match = re.search(rf'\b{re.escape(name)}="([^"]*)"', attrs or "")
    return html.unescape(match.group(1)) if match else fallback


def slug(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return value or "option"


def money(value: str) -> int:
    digits = re.sub(r"[^\d]", "", value or "")
    return int(digits) if digits else 0


def colour_css(label: str) -> str:
    low = label.lower()
    if "custom" in low or "multi" in low:
        return "conic-gradient(from 20deg,#ff2ea6,#ffd166,#25d366,#00d9ff,#8b3dff,#ff2ea6)"
    tokens = [t for t in re.split(r"\s*(?:&|,|/|\band\b)\s*", low) if t]
    mapping = [
        ("warm white", "#fff1d6"),
        ("cool white", "#eaf3ff"),
        ("soft pink", "#ff9bd2"),
        ("hot pink", "#ff168f"),
        ("ice blue", "#5ed6ff"),
        ("light blue", "#65c8ff"),
        ("golden yellow", "#ffc400"),
        ("saffron", "#ff8a00"),
        ("emerald", "#2ed36b"),
        ("green", "#2ed36b"),
        ("purple", "#8b3dff"),
        ("yellow", "#ffc400"),
        ("orange", "#ff8a00"),
        ("gold", "#ffc400"),
        ("pink", "#ff2ea6"),
        ("white", "#f4f6ff"),
        ("blue", "#2587ff"),
        ("red", "#ff2f45"),
        ("cyan", "#00d9ff"),
    ]
    found = []
    for token in tokens:
        for needle, hex_value in mapping:
            if needle in token:
                found.append(hex_value)
                break
    if not found:
        return "#7c8091"
    if len(found) == 1:
        return found[0]
    if len(found) == 2:
        return f"linear-gradient(135deg,{found[0]} 0 50%,{found[1]} 50% 100%)"
    stops = []
    for i, color in enumerate(found):
        start = round(i * 100 / len(found))
        end = round((i + 1) * 100 / len(found))
        stops.append(f"{color} {start}% {end}%")
    return "linear-gradient(135deg," + ",".join(stops) + ")"


def parse_size_options(select_html: str):
    options = []
    for attrs, label_html in re.findall(r"<option\b([^>]*)>([\s\S]*?)</option>", select_html):
        label = text_only(label_html)
        clean = re.sub(r"\s+", " ", label.replace("–", " - ").replace("—", " - ")).strip()
        parts = [p for p in re.split(r"\s+-\s+", clean) if p.strip()]
        label_main = parts[0] if parts else clean
        price = money(attr(attrs, "data-price", ""))
        if not price:
            price_match = re.search(r"(?:₹|Rs\.?)\s*([\d,]+)", clean, re.I)
            price = money(price_match.group(1)) if price_match else 0
        dims_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:in|inch|inches|\"|”)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:in|inch|inches|\"|”)?", clean, re.I)
        dims = f'{dims_match.group(1)}" × {dims_match.group(2)}"' if dims_match else ""
        is_custom = "custom" in label_main.lower()
        value = attr(attrs, "value", "") or ("custom" if is_custom else slug(label_main))
        if is_custom:
            value = "custom"
            dims = "Tell us your size"
        options.append(
            {
                "value": value,
                "label": "Custom size" if is_custom else label_main,
                "price": price,
                "dims": dims,
                "selected": "selected" in attrs,
                "custom": is_custom,
            }
        )
    selected = next((i for i, o in enumerate(options) if o["selected"]), None)
    if selected is None:
        selected = next((i for i, o in enumerate(options) if "medium" in o["label"].lower()), 0)
    for i, option in enumerate(options):
        option["selected"] = i == selected
    return options


def parse_colour_options(select_html: str):
    options = []
    for attrs, label_html in re.findall(r"<option\b([^>]*)>([\s\S]*?)</option>", select_html):
        label = text_only(label_html)
        if not label:
            continue
        options.append(
            {
                "value": label,
                "label": label,
                "dot": colour_css(label),
                "selected": "selected" in attrs,
            }
        )
    selected = next((i for i, o in enumerate(options) if o["selected"]), 0)
    for i, option in enumerate(options):
        option["selected"] = i == selected
    return options


def extract_product(path: Path):
    text = path.read_text(encoding="utf-8")
    if path.name in SKIP or 'class="sp-detail"' not in text or "sp-detail-copy" not in text:
        return None
    main_match = re.search(r'<main id="main"><div class="container">([\s\S]*?)</div></main>', text)
    if not main_match:
        return None
    inner = main_match.group(1)

    breadcrumb_match = re.search(r'<nav aria-label="Breadcrumb"[^>]*>([\s\S]*?)</nav>', inner)
    crumb_links = re.findall(r'<a\s+href="([^"]+)"[^>]*>([\s\S]*?)</a>', breadcrumb_match.group(1)) if breadcrumb_match else []
    if len(crumb_links) < 3:
        return None
    category_href, category_label = crumb_links[-1]
    category_href = html.unescape(category_href)
    category_label = text_only(category_label)

    h1_match = re.search(r"<h1>([\s\S]*?)</h1>", inner)
    if not h1_match:
        return None
    name = text_only(h1_match.group(1))

    eyebrow_match = re.search(r'<p class="sp-eyebrow">([\s\S]*?)</p>', inner)
    eyebrow = text_only(eyebrow_match.group(1)) if eyebrow_match else ""

    tagline_match = re.search(r"</h1>\s*<p>([\s\S]*?)</p>", inner)
    tagline = text_only(tagline_match.group(1)) if tagline_match else ""

    img_match = re.search(r'<img class="sp-detail-img"([^>]*)>', inner)
    if not img_match:
        return None
    img_attrs = img_match.group(1)
    image = attr(img_attrs, "src", "")
    image_alt = attr(img_attrs, "alt", name)
    image_width = attr(img_attrs, "width", "1000")
    image_height = attr(img_attrs, "height", "1000")

    size_match = re.search(r'<select id="sp-size">([\s\S]*?)</select>', inner)
    colour_match = re.search(r'<select id="sp-colour">([\s\S]*?)</select>', inner)
    size_select = size_match.group(0) if size_match else ""
    colour_select = colour_match.group(0) if colour_match else ""
    sizes = parse_size_options(size_match.group(1)) if size_match else []
    colours = parse_colour_options(colour_match.group(1)) if colour_match else []

    if not sizes:
        return None

    points_match = re.search(r'<ul class="sp-points">([\s\S]*?)</ul>', inner)
    points = [text_only(li) for li in re.findall(r"<li>([\s\S]*?)</li>", points_match.group(1))] if points_match else []
    points = [p for p in points if p][:5] or DEFAULT_POINTS

    disclaimers = [text_only(p) for p in re.findall(r'<p class="sp-disclaimer">([\s\S]*?)</p>', inner)]
    disclaimers = [d for d in disclaimers if d]
    short_note = disclaimers[0] if disclaimers else "Design preview. Final fabricated sign appearance is confirmed in your digital mockup."
    long_note = max(disclaimers, key=len) if len(disclaimers) > 1 else ""

    made_match = re.search(r"<p><strong>Made-to-order product</strong>([\s\S]*?)</p>", inner)
    made_note = text_only(made_match.group(0)) if made_match else ""

    quote_match = re.search(r'<div class="sp-quote">([\s\S]*?)</div>', inner)
    quote_html = quote_match.group(1) if quote_match else ""
    quote_links = re.findall(r'<a\b([^>]*)>([\s\S]*?)</a>', quote_html)
    wa_href = ""
    wa_number = "919958657208"
    customise_href = "custom-neon-sign.html"
    for attrs, _label in quote_links:
        href = attr(attrs, "href", "")
        if "wa.me" in href or attr(attrs, "id", "") == "sp-order":
            wa_href = href
            number_match = re.search(r"wa\.me/(?:%2B|\+)?(\d+)", href)
            if number_match:
                wa_number = number_match.group(1)
        if "custom-neon-sign.html" in href:
            customise_href = href

    related_match = re.search(r'<section class="sp-related">([\s\S]*?)</section>', inner)
    related_links = []
    if related_match:
        for article in re.findall(r'<article class="sp-card">([\s\S]*?)</article>', related_match.group(1)):
            link_match = re.search(r'<a\s+href="([^"]+)"', article)
            if link_match:
                related_links.append(html.unescape(link_match.group(1)))

    return {
        "path": path,
        "name": name,
        "eyebrow": eyebrow,
        "tagline": tagline,
        "image": image,
        "image_alt": image_alt,
        "image_width": image_width,
        "image_height": image_height,
        "category_href": category_href,
        "category_label": category_label,
        "sizes": sizes,
        "colours": colours,
        "size_select": size_select,
        "colour_select": colour_select,
        "points": points,
        "short_note": short_note,
        "long_note": long_note,
        "made_note": made_note,
        "wa_href": wa_href,
        "wa_number": wa_number,
        "customise_href": customise_href,
        "related_links": related_links,
    }


def size_buttons(sizes) -> str:
    rows = []
    for size in sizes:
        active = " is-active" if size["selected"] else ""
        pressed = "true" if size["selected"] else "false"
        if size["custom"]:
            inner = '<strong>Custom size</strong><span>Tell us your size</span>'
        else:
            inner = f'<strong>{esc(size["label"])}</strong><span>({esc(size["dims"])})</span>' if size["dims"] else f'<strong>{esc(size["label"])}</strong><span>Made to size</span>'
        rows.append(
            f'<button type="button" class="pdp-size-option{active}" data-value="{esc(size["value"])}" '
            f'data-price="{size["price"] or ""}" data-size-label="{esc(size["label"])}" '
            f'data-dimensions="{esc(size["dims"])}" aria-pressed="{pressed}">{inner}</button>'
        )
    return "".join(rows)


def colour_buttons(colours) -> str:
    rows = []
    for colour in colours:
        active = " is-active" if colour["selected"] else ""
        pressed = "true" if colour["selected"] else "false"
        rows.append(
            f'<button type="button" class="pdp-colour{active}" data-value="{esc(colour["value"])}" '
            f'style="--dot:{esc(colour["dot"])}" aria-label="{esc(colour["label"])}" '
            f'title="{esc(colour["label"])}" aria-pressed="{pressed}"></button>'
        )
    return "".join(rows)


def default_size(sizes):
    return next((s for s in sizes if s["selected"]), sizes[0])


def default_colour(colours):
    return next((c for c in colours if c["selected"]), colours[0] if colours else {"value": "As shown"})


def wa_message(product, size, colour) -> str:
    size_text = "Custom size" if size["custom"] else size["label"] + (f' ({size["dims"]})' if size["dims"] else "")
    return (
        f'Hi Neonix, I am interested in the {product["name"]}. Size: {size_text}. '
        f'Colour: {colour["value"]}. Please share the price, mockup and delivery details.'
    )


def related_cards(product, catalog) -> str:
    group = [item for item in catalog if item["category_href"] == product["category_href"] and item["path"].name != product["path"].name]
    by_name = {item["path"].name: item for item in catalog}
    chosen = []
    seen = {product["path"].name}
    for href in product["related_links"]:
        filename = href.split("#")[0].split("?")[0]
        item = by_name.get(filename)
        if item and filename not in seen:
            chosen.append(item)
            seen.add(filename)
    for item in group:
        if len(chosen) >= 5:
            break
        if item["path"].name not in seen:
            chosen.append(item)
            seen.add(item["path"].name)
    if len(chosen) < 5:
        for item in catalog:
            if len(chosen) >= 5:
                break
            if item["path"].name not in seen:
                chosen.append(item)
                seen.add(item["path"].name)

    cards = []
    for item in chosen[:5]:
        cards.append(
            f'<article class="pdp-related-card"><a href="{esc(item["path"].name)}" aria-label="View {esc(item["name"])}">'
            f'<img src="{esc(item["image"])}" alt="{esc(item["image_alt"])}" loading="lazy" width="1000" height="1000">'
            f'<span class="pdp-related-name">{esc(item["name"])}</span></a>'
            f'<button type="button" class="pdp-heart pdp-heart-sm" data-wishlist-id="{esc(item["path"].name)}" '
            f'aria-label="Save {esc(item["name"])} to wishlist" aria-pressed="false">{HEART}</button></article>'
        )
    return "".join(cards)


def build_main(product, catalog) -> str:
    short = CATEGORY_SHORT.get(product["category_href"], product["category_label"].replace(" Neon Signs", ""))
    default_size_opt = default_size(product["sizes"])
    default_colour_opt = default_colour(product["colours"])
    wa_href = f'https://wa.me/{product["wa_number"]}?text={urllib.parse.quote(wa_message(product, default_size_opt, default_colour_opt))}'
    customise_href = esc(product["customise_href"])

    sizes_html = size_buttons(product["sizes"])
    colours_html = colour_buttons(product["colours"])

    price_text = "Custom size" if default_size_opt["custom"] or not default_size_opt["price"] else "\u20b9" + f'{default_size_opt["price"]:,}'
    size_text = "Request quote" if default_size_opt["custom"] or not default_size_opt["price"] else default_size_opt["label"] + " Size"

    perks = []
    for i, point in enumerate(product["points"][:5]):
        perks.append(f'<div class="pdp-perk">{PERK_ICONS[i] if i < len(PERK_ICONS) else PERK_ICONS[0]}<span>{esc(point)}</span></div>')

    steps = [
        ("Choose Your Design", "Browse or create your sign", HOW_ICONS[0]),
        ("Customise It", "Select size, colour &amp; add-ons", HOW_ICONS[1]),
        ("Confirm Order", "Review and approve design", HOW_ICONS[2]),
        ("Get It Delivered", "Across Delhi NCR &amp; India", HOW_ICONS[3]),
    ]
    steps_html = "".join(
        f'<div class="pdp-how-step"><span class="pdp-how-num">{i + 1}</span>{icon}'
        f'<div><strong>{title}</strong><span class="pdp-how-sub">{sub}</span></div></div>'
        for i, (title, sub, icon) in enumerate(steps)
    )

    related = related_cards(product, catalog)
    fine_parts = []
    if product["made_note"]:
        fine_parts.append(f'<p>{esc(product["made_note"])}</p>')
    if product["long_note"]:
        fine_parts.append(f'<p>{esc(product["long_note"])}</p>')
    elif product["short_note"]:
        fine_parts.append(f'<p>{esc(product["short_note"])}</p>')
    fineprint = ""
    if fine_parts:
        fineprint = (
            '<details class="pdp-fineprint"><summary>Price, size &amp; delivery details</summary>'
            + "".join(fine_parts)
            + "</details>"
        )

    eyebrow_html = f'<p class="pdp-eyebrow">{esc(product["eyebrow"])}</p>' if product["eyebrow"] else ""
    colour_label = esc(default_colour_opt["value"])

    size_select = product["size_select"]
    if size_select:
        size_select = size_select.replace('<select id="sp-size">', '<select id="sp-size" class="pdp-hidden-select" aria-hidden="true" tabindex="-1">', 1)
    colour_select = product["colour_select"]
    if colour_select:
        colour_select = colour_select.replace('<select id="sp-colour">', '<select id="sp-colour" class="pdp-hidden-select" aria-hidden="true" tabindex="-1">', 1)

    return f'''<nav class="pdp-breadcrumb" aria-label="Breadcrumb">
  <a href="index.html">Home</a><span class="pdp-bc-sep" aria-hidden="true">/</span>
  <a href="{esc(product["category_href"])}">{esc(short)}</a><span class="pdp-bc-sep" aria-hidden="true">/</span>
  <span aria-current="page">{esc(product["name"])}</span>
</nav>
<section class="sp-detail pdp" aria-labelledby="pdp-title">
  <div class="pdp-gallery">
    <div class="pdp-stage" data-view="full">
      <img class="sp-detail-img pdp-main-img" src="{esc(product["image"])}" alt="{esc(product["image_alt"])}" width="{esc(product["image_width"])}" height="{esc(product["image_height"])}">
      <button type="button" class="pdp-heart" data-wishlist-id="{esc(product["path"].name)}" aria-label="Save {esc(product["name"])} to wishlist" aria-pressed="false">{HEART}</button>
    </div>
    <div class="pdp-thumbs" aria-label="Product image views">
      <button type="button" class="pdp-thumb is-active" data-view="full" aria-label="Full view" aria-pressed="true"><img src="{esc(product["image"])}" alt="" aria-hidden="true" loading="lazy"></button>
      <button type="button" class="pdp-thumb" data-view="left" aria-label="Detail view, left side" aria-pressed="false"><img src="{esc(product["image"])}" alt="" aria-hidden="true" loading="lazy"></button>
      <button type="button" class="pdp-thumb" data-view="center" aria-label="Detail view, centre" aria-pressed="false"><img src="{esc(product["image"])}" alt="" aria-hidden="true" loading="lazy"></button>
      <button type="button" class="pdp-thumb" data-view="right" aria-label="Detail view, right side" aria-pressed="false"><img src="{esc(product["image"])}" alt="" aria-hidden="true" loading="lazy"></button>
    </div>
    <p class="pdp-preview-note">Select a colour to preview the neon shade. Final colour, size and acrylic finish are confirmed in your digital mockup.</p>
  </div>
  <div class="pdp-info">
    {eyebrow_html}
    <h1 id="pdp-title">{esc(product["name"])}</h1>
    <p class="pdp-tagline">{esc(product["tagline"])}</p>
    <div class="pdp-price-row">
      <span class="pdp-price" data-pdp-price>{price_text}</span>
      <span class="pdp-price-size" data-pdp-size-label>{size_text}</span>
    </div>
    <div class="pdp-step">
      <p class="pdp-step-title"><span class="pdp-step-num">1</span> Select Preferred Size</p>
      <div class="pdp-size-options" role="group" aria-label="Select preferred size">{sizes_html}</div>
    </div>
    <div class="pdp-step">
      <p class="pdp-step-title"><span class="pdp-step-num">2</span> Select Neon Colour <span class="pdp-step-value" data-pdp-colour-label>{colour_label}</span></p>
      <div class="pdp-colours" role="group" aria-label="Select neon colour">{colours_html}</div>
    </div>
    <div class="pdp-cta">
      <a class="btn pdp-btn-primary" id="sp-order" data-pdp-whatsapp href="{esc(wa_href)}" target="_blank" rel="noopener">{WA_ICON}<span>Request price on WhatsApp</span>{ARROW}</a>
      <a class="btn pdp-btn-secondary" href="{customise_href}">{PENCIL}<span>Customise in the designer</span></a>
    </div>
    <div class="pdp-cart-actions" data-cart-actions></div>
    {fineprint}
    {size_select}
    {colour_select}
  </div>
</section>
<div class="pdp-perks">{''.join(perks)}</div>
<section class="pdp-how" aria-labelledby="pdp-how-title">
  <h2 id="pdp-how-title">How Ordering Works</h2>
  <div class="pdp-how-grid">{steps_html}</div>
  <p class="pdp-how-links"><a href="shipping.html">Delivery information</a><span>·</span><a href="returns.html">Returns policy</a><span>·</span><a href="{esc(product["category_href"])}">Back to {esc(product["category_label"])}</a></p>
</section>
<section class="sp-related pdp-related" aria-labelledby="pdp-related-title">
  <h2 id="pdp-related-title">Related <span>{esc(short)}</span> Neon Signs</h2>
  <div class="pdp-related-grid">{related}</div>
</section>
<div class="pdp-sticky-buy">
  <div class="pdp-sticky-price"><strong data-pdp-sticky-price>{price_text}</strong><span data-pdp-sticky-size>{size_text}</span></div>
  <a class="pdp-sticky-cta" data-pdp-whatsapp href="{esc(wa_href)}" target="_blank" rel="noopener">{WA_ICON}<span>Request on WhatsApp</span></a>
</div>
<nav class="pdp-mobile-nav" aria-label="Quick navigation">
  <a href="index.html">{HOME_ICON}<span>Home</span></a>
  <a href="custom-neon-sign.html">{PENCIL}<span>Designer</span></a>
  <a href="shop.html">{SHOP_ICON}<span>Shop</span></a>
  <button type="button" data-pdp-more>{MORE_ICON}<span>More</span></button>
</nav>'''


def update_header(text: str, category_href: str) -> str:
    text = text.replace(">Design Neon</a>", ">Design Your Sign</a>")

    def mark(block_match):
        block = block_match.group(0)
        block = re.sub(r'(<a href="[^"]+")\s+aria-current="page"', r"\1", block)
        needle = f'<a href="{category_href}"'
        if needle in block:
            block = block.replace(needle, needle + ' aria-current="page"', 1)
        return block

    text = re.sub(r'<nav class="nav-cats"[\s\S]*?</nav>', mark, text, count=1)
    text = re.sub(r'<nav class="mobile-drawer"[\s\S]*?</nav>', mark, text, count=1)
    return text


def add_assets(text: str) -> str:
    text = re.sub(r"approved-ui\.css\?v=[\d.]+", f"approved-ui.css?v={VERSION}", text)
    text = re.sub(r"product-ui\.css\?v=[\w.-]+", f"product-ui.css?v={VERSION}", text)
    text = re.sub(r"js/product\.js\?v=[\w.-]+", f"js/product.js?v={VERSION}", text)
    if "product-ui.css" not in text:
        link = f'<link rel="stylesheet" href="css/product-ui.css?v={VERSION}">'
        approved = re.search(r'<link rel="stylesheet" href="css/approved-ui\.css\?v=[^"]+">', text)
        if approved:
            text = text[: approved.end()] + link + text[approved.end():]
        else:
            text = text.replace("</head>", link + "</head>", 1)
    if "js/product.js" not in text:
        script = f'<script src="js/product.js?v={VERSION}"></script>'
        cart = re.search(r'<script src="js/cart\.js[^"]*"></script>', text)
        if cart:
            text = text[: cart.end()] + script + text[cart.end():]
        else:
            text = text.replace("</body>", script + "</body>", 1)
    return text


def clean_old_assets(text: str) -> str:
    # Old inline per-product price/WhatsApp script is replaced by js/product.js.
    text = re.sub(
        r"<script>\s*\(function\(\)\{var b=document\.getElementById\(['\"]sp-order['\"]\)[\s\S]*?</script>",
        "",
        text,
    )
    # A few spiritual pages carry a duplicate inline sp-detail style block.
    text = re.sub(r"<style>\.sp-detail\{[\s\S]*?</style>", "", text, count=1)
    # Add the page scope used by the sticky mobile bar / nav.
    if re.search(r"<body>", text, re.I):
        text = re.sub(r"<body>", '<body class="pdp-page">', text, count=1, flags=re.I)
    elif re.search(r'<body class="([^"]*)"', text, re.I) and "pdp-page" not in re.search(r'<body class="([^"]*)"', text, re.I).group(1):
        text = re.sub(r'<body class="([^"]*)"', r'<body class="\1 pdp-page"', text, count=1, flags=re.I)
    return text


def main() -> int:
    dry = "--dry-run" in sys.argv
    sample = None
    if "--sample" in sys.argv:
        idx = sys.argv.index("--sample")
        if idx + 1 < len(sys.argv):
            sample = sys.argv[idx + 1]

    pages = sorted(ROOT.glob("*.html"))
    catalog = []
    raw = {}
    for page in pages:
        data = extract_product(page)
        if data:
            catalog.append(data)
            raw[page.name] = (page, page.read_text(encoding="utf-8"))

    if not catalog:
        print("No catalog product pages found.")
        return 1

    updated = 0
    for page in pages:
        if page.name not in raw:
            continue
        text = raw[page.name][1]
        product = next(item for item in catalog if item["path"] == page)
        new_main = build_main(product, catalog)
        old_main_match = re.search(r'<main id="main"><div class="container">[\s\S]*?</div></main>', text)
        if not old_main_match:
            continue
        new_text = text[: old_main_match.start()] + '<main id="main"><div class="container">\n' + new_main + "\n</div></main>" + text[old_main_match.end():]
        new_text = update_header(new_text, product["category_href"])
        new_text = clean_old_assets(new_text)
        new_text = add_assets(new_text)
        if sample and page.name != sample:
            continue
        if new_text != text:
            updated += 1
            if dry:
                if sample:
                    print(new_text)
            else:
                page.write_text(new_text, encoding="utf-8", newline="")
                print(f"updated {page.name}")

    # Headers on non-product pages still get the new CTA label and cache-bust.
    for page in pages:
        if page.name in raw:
            continue
        text = page.read_text(encoding="utf-8")
        new_text = text.replace(">Design Neon</a>", ">Design Your Sign</a>")
        new_text = re.sub(r"approved-ui\.css\?v=[\d.]+", f"approved-ui.css?v={VERSION}", new_text)
        if new_text != text and not dry:
            page.write_text(new_text, encoding="utf-8", newline="")
            updated += 1

    mode = "would update" if dry else "updated"
    print(f"{mode} {updated} file(s); catalog pages: {len(catalog)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
