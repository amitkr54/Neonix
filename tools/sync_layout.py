#!/usr/bin/env python3
"""Regenerate static header/footer blocks across all HTML pages.

Source of truth for nav/footer layout is this script. Config values are read
from js/config.js. Run after changing nav items, footer links, or contact/policy
text:

    python tools/sync_layout.py

The JS runtime (js/app.js) keeps behavior (menu/search/escape) but does not
overwrite prerendered header/footer when they are already present.
"""
from __future__ import annotations
import html, json, pathlib, re, sys, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent

NAV = [
    ("index.html", "Home"),
    ("design.html", "Custom Neon"),
    ("shop.html", "Shop All"),
    ("neon-sign-templates.html", "Templates"),
    ("our-work.html", "Our Work"),
    ("about.html", "About"),
    ("faq.html", "FAQ"),
    ("contact.html", "Contact"),
]
CATS = [
    ("restaurant-neon-signs.html", "Restaurant & Cafe"),
    ("shop-bar-neon-signs.html", "Shop"),
    ("business-logo-neon-signs.html", "Business Logo"),
    ("salon-neon-signs.html", "Salon & Beauty"),
    ("gym-neon-signs.html", "Gym & Fitness"),
    ("wedding-neon-signs-delhi.html", "Wedding"),
    ("birthday-neon-signs.html", "Birthday"),
    ("bedroom-neon-signs.html", "Bedroom"),
    ("name-neon-signs.html", "Name Signs"),
]

def esc(s: str) -> str:
    return html.escape(str(s), quote=True)

def read_config() -> dict:
    t = (ROOT / "js/config.js").read_text(encoding="utf-8")
    def get(key, default=""):
        m = re.search(rf'\b{re.escape(key)}\s*:\s*"([^"]*)"', t)
        return m.group(1) if m else default
    return {
        "brand": get("brand", "Neonix"),
        "shipping": get("shipping", "Free delivery across Delhi NCR by Porter"),
        "deliveryTime": get("deliveryTime", "2–3 business days"),
        "phoneHref": get("phoneHref", "+919958657208"),
        "phoneDisplay": get("phoneDisplay", "+91 99586 57208"),
        "email": get("email", ""),
        "address": get("address", ""),
        "hours": get("hours", ""),
        "googleProfileUrl": get("googleProfileUrl", ""),
        "gstNote": get("gstNote", ""),
        "domain": get("domain", "https://neon.signageworks.in"),
        "tagline": get("tagline", ""),
        "whatsapp": get("whatsapp", "919958657208"),
    }

def nav_html(page: str) -> str:
    return "".join(
        f'<a href="{h}"{" aria-current=\"page\"" if page == h else ""}>{esc(label)}</a>'
        for h, label in NAV
    )

def cat_html(page: str) -> str:
    return "".join(
        f'<a href="{h}"{" aria-current=\"page\"" if page == h else ""}>{esc(label)}</a>'
        for h, label in CATS
    )

def render_header(page: str, cfg: dict) -> str:
    return f'''<div id="site-header">
        <div class="top-strip">{esc(cfg['shipping'])} · {esc(cfg['deliveryTime'])}</div>
        <header class="site-header">
          <div class="container nav-row">
            <button type="button" class="icon-trigger menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="17" y2="18"/></svg>
            </button>
            <a class="brand-link" href="index.html" aria-label="{esc(cfg['brand'])} home">
              <img class="brand-logo-img" src="images/logo-neon.png" alt="{esc(cfg['brand'])}" width="160" height="50" />
            </a>
            <nav class="nav-links" aria-label="Main navigation">{nav_html(page)}</nav>
            <div class="nav-actions">
              <button type="button" class="icon-trigger" id="header-search-toggle" aria-label="Search signs" aria-expanded="false" aria-controls="header-search-bar">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>
              </button>
              <a class="icon-trigger" href="shop.html" aria-label="Browse sign catalog">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
              </a>
              <a class="btn btn-primary btn-sm desktop-cta" href="design.html">Design Neon</a>
            </div>
          </div>
          <nav class="nav-cats" aria-label="Neon signs by type">
            <div class="container">{cat_html(page)}</div>
          </nav>
          <div class="header-search-bar" id="header-search-bar">
            <div class="container">
              <form class="header-search-form" action="shop.html" method="get">
                <input class="input" type="search" name="q" id="header-search-input" placeholder="Search wedding, cafe, salon, custom sign..." aria-label="Search neon signs" />
                <button class="btn btn-cyan btn-sm" type="submit">Search</button>
              </form>
            </div>
          </div>
          <nav class="mobile-drawer" id="mobile-drawer" aria-label="Mobile navigation">
            {nav_html(page)}
            <p class="drawer-title">Neon signs by type</p>
            {cat_html(page)}
          </nav>
        </header></div>'''

def render_footer(cfg: dict) -> str:
    wa = f"https://wa.me/{cfg['whatsapp']}?text=Hi%20Neonix%2C%20I%20want%20to%20enquire%20about%20a%20custom%20LED%20neon%20sign."
    return f'''<div id="site-footer">
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <a href="index.html" aria-label="{esc(cfg['brand'])} home" style="display:inline-block">
                  <img class="brand-logo-img" src="images/logo-neon.png" alt="{esc(cfg['brand'])}" width="150" height="47" />
                </a>
                <p class="section-sub" style="margin-top:0.65rem">{esc(cfg['tagline'])}</p>
                <p class="section-sub" style="margin-top:0.45rem;font-size:0.84rem">{esc(cfg['shipping'])}.</p>
              </div>
              <div>
                <h4>Explore</h4>
                <ul class="footer-links">
                  <li><a href="design.html">Custom Neon Designer</a></li>
                  <li><a href="shop.html">Ready-to-Order Signs</a></li>
                  <li><a href="neon-sign-templates.html">Neon Sign Templates</a></li>
                  <li><a href="restaurant-neon-signs.html">Restaurant, Cafe &amp; Bar Signs</a></li>
                  <li><a href="name-neon-signs.html">Name Neon Signs</a></li>
                  <li><a href="shop-bar-neon-signs.html">Shop &amp; Bar Signs</a></li>
                  <li><a href="birthday-neon-signs.html">Birthday &amp; Party Signs</a></li>
                  <li><a href="salon-neon-signs.html">Salon &amp; Beauty Signs</a></li>
                  <li><a href="gym-neon-signs.html">Gym &amp; Fitness Signs</a></li>
                  <li><a href="our-work.html">Our Work</a></li>
                  <li><a href="neon-sign-price.html">Neon Sign Price</a></li>
                  <li><a href="about.html">About Us</a></li>
                  <li><a href="faq.html">FAQs</a></li>
                  <li><a href="contact.html">Custom Logo Quote</a></li>
                </ul>
              </div>
              <div>
                <h4>Policies</h4>
                <ul class="footer-links">
                  <li><a href="shipping.html">Shipping &amp; Delivery</a></li>
                  <li><a href="returns.html">Warranty &amp; Returns</a></li>
                  <li><a href="privacy.html">Privacy Policy</a></li>
                  <li><a href="terms.html">Terms &amp; Conditions</a></li>
                </ul>
              </div>
              <div>
                <h4>Contact</h4>
                <ul class="footer-links">
                  <li><a href="tel:{esc(cfg['phoneHref'])}">{esc(cfg['phoneDisplay'])}</a></li>
                  <li><a href="mailto:{esc(cfg['email'])}">{esc(cfg['email'])}</a></li>
                  <li><span>{esc(cfg['address'])}</span></li>
                  <li><span>{esc(cfg['hours'])}</span></li>
                  <li><a href="{esc(cfg['googleProfileUrl'])}" target="_blank" rel="noopener">Find us on Google</a></li>
                </ul>
              </div>
            </div>
            <div class="footer-bottom">
              <span>© 2026 {esc(cfg['brand'])} · {esc(cfg['domain'].replace('https://',''))}</span>
              <span>{esc(cfg['gstNote'])}</span>
            </div>
          </div>
        </footer>
        <a class="wa-float" href="{wa}" target="_blank" rel="noopener" aria-label="Order on WhatsApp">
          <span>Order On</span>
          <span class="wa-float-icon" aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 0 5.4 0 12c0 2.1.6 4.2 1.6 6L0 24l6.2-1.6A12 12 0 0 0 12 24c6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.5zM12 21.8c-1.8 0-3.6-.5-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9A9.7 9.7 0 0 1 21.8 12c0 5.4-4.4 9.8-9.8 9.8zm5.4-7.3c-.3-.1-1.7-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.4-.5.3-.5v-.5c-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.4.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.3z"/></svg>
          </span>
        </a></div>'''

def replace_block(text: str, mount_id: str, new_block: str, end_marker: str) -> tuple[str, bool]:
    # empty placeholder
    empty = f'<div id="{mount_id}"></div>'
    if empty in text:
        return text.replace(empty, new_block, 1), True
    # existing prerendered block
    start = text.find(f'<div id="{mount_id}">')
    if start == -1:
        return text, False
    end = text.find(end_marker, start)
    if end == -1:
        return text, False
    end = end + len(end_marker)
    return text[:start] + new_block + text[end:], True

def main() -> int:
    dry = "--dry-run" in sys.argv
    cfg = read_config()
    updated = 0
    skipped = 0
    for p in sorted(ROOT.glob("*.html")):
        t = p.read_text(encoding="utf-8")
        original = t
        t, h_ok = replace_block(t, "site-header", render_header(p.name, cfg), "</header></div>")
        t, f_ok = replace_block(t, "site-footer", render_footer(cfg), "</a></div>")
        if not h_ok and not f_ok:
            skipped += 1
            continue
        if t != original:
            updated += 1
            if not dry:
                p.write_text(t, encoding="utf-8", newline="")
        else:
            skipped += 1
    mode = "would update" if dry else "updated"
    print(f"{mode} {updated} file(s), skipped {skipped}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
