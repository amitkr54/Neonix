# Neonix approved UI update — v2.1.3

This package applies the selected NEONIX visual direction to the existing static website.

## v2.1.3 — Product page redesign

Applied to all 95 standard catalogue product pages (the legacy `custom-neon-package.html` and the seven original `.product-detail` pages keep their existing layouts).

- New product layout in `css/product-ui.css`: breadcrumb, square gallery stage, thumbnail views, size selector, colour selector, WhatsApp/customise CTAs, cart actions, trust strip, ordering steps, related designs, and mobile sticky purchase bar with bottom navigation.
- Product images now use `object-fit: contain` in a square stage, so the complete neon sign is visible instead of being cropped by the gallery frame.
- Added the ten standard neon colours site-wide: White, Pink, Green, Blue, Purple, Orange, Ice blue, Warm white, Red and Yellow. Existing product-specific combination colours and Custom options are retained after the standard palette.
- Selecting a colour now applies a stronger colour-preview wash to the product image and thumbnails, and updates the hidden cart colour value, the colour label and the WhatsApp message. The page notes that the final colour is confirmed in the digital mockup.
- Preserved existing product URLs, metadata, structured data, size prices, disclaimers, cart/checkout hooks and WhatsApp numbers.
- Updated the site-wide header CTA to “Design Your Sign” and bumped `approved-ui.css` to v2.1.3.
- Added `tools/apply_product_ui.py` for repeatable catalogue-page regeneration and `APPROVED-UI-UPDATE.md` notes for this release.

## v2.0.0 — Theme pass

### Included
- Added `css/approved-ui.css` as a presentation-only responsive theme layer.
- Updated all site header/footer logo references to `images/neonix-logo.svg`.
- Added `images/neonix-favicon.svg` while retaining the PNG favicon and Apple touch icon fallback.
- Added `images/home-hero-approved.png` as the new homepage café hero visual.
- Linked the approved theme stylesheet from the site's HTML pages that already load the main stylesheet.
- Added responsive styling for the homepage, category collection pages, and custom neon designer.

## Preserved
- Existing HTML page content, URLs, metadata, and structured data.
- Existing product catalogue and image assets.
- Existing custom designer markup, form controls, JavaScript hooks, pricing, export actions, and WhatsApp ordering flow.
- Existing PNG favicon and other original assets.

## Notes
The update is a front-end theme pass. It does not deploy changes to the live domain or alter server/payment configuration.
