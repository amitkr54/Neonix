## Unreleased
- Removed only the 40 computer-drawn/SVG-like product pages and their cards; the 80 photoreal AI-image products, real product photos and spiritual pages are kept.
- Removed those 40 URLs from sitemap.xml and added 301 redirects to their category pages.
- Added tools/remove_svg_products.py for the audited, repeatable cleanup.

## 1.9.45
- Area price is now worked out on the neon sign size (acrylic size minus 2 in each way), as the designer does; the acrylic size is what is shown. Makeup Small set to about 24 x 24 in.

## 1.9.44
- Sizes shown are the acrylic base: neon sign size plus 2 in on width and height. Script-name widths calibrated from the Simran CorelDRAW trace (21.8 x 12.1 in at 3 in letters = 18.2 x 10.1 in at the 2.5 in minimum). Prices recalculated on the acrylic size.

## 1.9.43
- Icon rule changed: pricing.iconMake.bendRadiusMm is now 8 mm (6 mm tube) and 11 mm (8 mm tube), because the workshop makes full circles about 16 mm across. The crown's smallest size drops from 10.5 x 8.8 in to about 6.5 x 5.5 in.
- All 80 AI-image sizes and prices recalculated with this rule; Baby Name uses the shop's own CorelDRAW trace (21 x 14 in).

## 1.9.42
- Sizes re-measured from each picture: the sign shape (width to height) is taken from the AI image, scaled so letters meet the minimum letter size and icons meet the icon-limit table. A size is only offered if it fits the 96 x 48 in sheet (turned if needed). Prices then follow the standard price method with 399 per icon.

## 1.9.41
- Sizes and prices added for the 80 products that now have real AI images. Each design was run through the designer with the wording, font and icon shown in its picture, so Small / Medium / Large show the real width x height and the price from the standard method (character price or sign area, plus icon price). Every size listed fits inside the 8 ft x 4 ft acrylic limit.
- Product pages: size menu shows size and price, live price line, WhatsApp order message includes the chosen size, designer link matches the picture. Category grids and related-design cards show a 'From' price.
- Script designs are priced with Allura, a closest-match monoline script that is far narrower than Callifornia.

## 1.9.40
- Real AI images added: Cafe & Bar banner, Ice Cream, Bar trio, Coffee and Cake; Shop & Bar: Bar; Restaurant: Pizza and Beer, Burger and Fries.

## 1.9.39
- Restaurant category: real AI images in place for the banner and ten products (Pizza, Burger Joint, Momos, Biryani House, Open 24 Hours, Eat Well, Fries, Fresh salad, Subs, Best Burger in Town). Other categories still use drawn previews.

## 1.9.38
- All nine category pages (Restaurant, Cafe & Bar, Name, Shop & Bar, Birthday & Party, Salon & Beauty, Wedding, Bedroom & Home, Business Logo) now use the same layout as the Spiritual page: hero banner, product grid, ordering benefits and a custom-sign call to action. The existing gallery, guides and FAQs stay below.
- 108 new product pages (twelve per category) with size and colour choices, WhatsApp quote button, a "Customise in the designer" link and related designs. Added to the sitemap.
- Existing real-photo product pages now lead their category grids.
- New css/catalog.css; images/catalog/ holds the placeholder previews (computer-drawn). Replace any file there with an AI image of the same name and size; see IMAGE-PROMPTS.md.

## 1.9.37
- Main menu now lists the nine business-type pages (second row on desktop, in the drawer on mobile).

## 1.9.36
- Google Merchant Center preparation: merchant-feed.tsv (3 fixed designs) and merchant-feed-custom.tsv (4 personalised), cropped photos in images/merchant/, delivery/returns/warranty shown on product pages, return policy in Product schema.
- Online checkout and payment are not added yet.

## 1.9.35
- Each icon now has a smallest manufacturable size, measured from its artwork (tube gap, tightest curve, shortest piece). The designer will not draw, resize or price an icon below it, and shows the minimum under the size cards.
- Workshop rules are in js/config.js (pricing.iconMake). tools/measure_icon_limits.py rebuilds js/icon-limits.js after artwork changes.
- Some icon signs are now larger, so their live price can be higher than on the template pages.

## 1.9.34
- Multi-colour food and cafe icons: pizza, burger, coffee, beer, wine, cocktail, cake, chai, momo, ice cream, ice cream cone, milkshake, fries, salad, sub, fork and knife, plus all joined food boards.
- The designer icon picker now shows the full-colour artwork, and the live preview draws each neon tube segment with its own matching glow. Text and single-colour icons keep the selected colour.
- The icon colour panel shows a fixed-palette note when a multi-colour icon is selected; the WhatsApp order message marks the icon as multi-colour.
- Factory SVG/PDF exports now emit one NEON layer per icon colour, and the factory note records the multi-colour icon.
- Added images/logos/multi/ previews and tools/make_multicolour_icons.py to rebuild the palettes and js/icons-data.js.

## 1.9.33 (includes 1.9.32)
- Food and cafe templates moved off the Templates page to their own category pages: Restaurant Neon Signs (25 designs) and Cafe & Bar (14 designs, new section). The Templates page is now a hub that links to each business type.
- Five new icons from the supplied reference photo: ice cream cone (soft serve), sub sandwich, milkshake, french fries and salad bowl.
- Eleven joined boards that put two or three items on one sign: Burger + Fries, Burger + Milkshake, Pizza + Beer, Coffee + Cake, Ice Cream + Milkshake, Sub + Salad, Chai + Momo, and the trios Burger + Fries + Milkshake, Coffee + Cake + Ice Cream, Beer + Cocktail + Wine, Sub + Salad + Milkshake. Available in the designer icon picker and as ready-made templates.
- Designer: a joined board is priced at the icon price per item (2 items = 2 x 399) and its width estimate follows the board.
- Sixteen new template previews on a brick wall; ItemList schema on each page lists only that page's designs.

## 1.9.32 (includes 1.9.31)
- Fourteen new line icons in the designer: pizza, burger, coffee, fork and knife, wine, cocktail, beer, ice cream, chai, momo, cake, scissors, lipstick, camera.
- New Neon Sign Templates page with 23 ready-made restaurant and food designs: Buy this sign (WhatsApp) or Customise it (opens the designer pre-filled).
- New Restaurant Neon Signs page with the same templates, buying advice and FAQs.
- Nine icon-only outline templates (coffee cup with saucer, pizza, burger, cocktail, ice cream, beer, fork and knife, chai, momo).
- Designer fix: a sign with an icon and no words was sized at over 100 inches and priced at ₹1,35,774. It now sizes sensibly (Small about 12 in, Medium 17 in, Large 25 in tall) and starts at ₹2,399.
- Coffee Cup icon now has a saucer.
- Template pictures are computer-drawn design previews made with the designer, labelled "Design preview".
- Added Templates to the menu, footer links, sitemap and the cafe page.

## 1.9.30
- Replaced template/stock product and category images with real photos; product names, colours and pages updated to match.
- Real photo added to the top of each category page and Our Work.
- Removed the old images.

## 1.9.29
- Shop: category buttons under the filtered products; product names and images link to product pages.
- Seven product pages with unique titles, descriptions, prices and Product schema; added to sitemap.
- FAQs with FAQ schema on the Birthday and Salon pages.

## 1.9.28
- Removed the Creators and Auto shop categories and their three products.

## 1.9.27
- "See all our work" is now a centred button.
- Links inside page text are coloured and underlined.

## 1.9.26
- Turned four sideways signs upright.
- Gallery WhatsApp link is now a green button with icon.
- Version query on gallery media so browsers load the new files.

## 1.9.25
- Redesigned work galleries: rows follow photo shapes (no black bars), soft blurred fill, compact captions, hover glow.
- Darkened photo backgrounds; gallery videos play silently without the control bar.

## 1.9.24
- Added real photos and videos of Neonix signs (images/work/, videos/) with descriptive file names and alt text.
- Galleries added to the home page and the wedding, name, cafe, shop & bar, bedroom and business logo pages.
- New pages: Our Work, Birthday & Party Neon Signs, Salon & Beauty Neon Signs; nav, footer and sitemap updated.
- Photos cropped to remove clutter; a third-party phone number and QR code blurred or cropped out.

## 1.9.23
- Hybrid pricing: sign price = higher of character price and billable-area price.
- Base price Rs. 2,000 for all sizes; per character (spaces excluded): Small 200, Medium 300, Large 400.
- Area price = width x height in feet, each side rounded UP to the next 0.5 ft (minimum 1 ft), x Rs. 1,500 per sq ft. Rounded dimensions are internal only.
- Size cards now show the live price for each size (was a static "From" price).
- Limited each text line to 22 characters (3 lines max).
- Maximum sign (acrylic panel) size is now 8 ft x 4 ft; oversize text/size choices show a warning.
- SEO: new titles, descriptions and H1s targeting neon sign / custom neon sign / neon sign online Delhi NCR; richer LocalBusiness, WebSite, Breadcrumb and Product schema; missing Twitter tags added.
- Service-area business: street address removed from site and schema; "Home delivery across Delhi NCR" shown instead.
- Greater Noida removed from the delivery areas (site text and schema).
- Google Business Profile link added to the footer ("Find us on Google") and to schema (hasMap, sameAs).
- SEO content: expanded home, shop and four landing pages (copy + FAQs); new pages Name Neon Signs, Shop & Bar Neon Signs, Neon Sign Price; footer links; sitemap updated; "12 colours" corrected to 10.
- Delete/Backspace now removes the selected icon.
- Outdoor 50% now applies to the selected sign price (before icon and chain kit).

## 1.9.22
- Reduced colour swatch spacing and made swatch circles responsive to available panel width.
- Kept the full colour palette inside the designer panel; mobile slider remains for genuine overflow.

## 1.9.22
- Fixed compact-screen neon colour slider detection and arrow visibility.
- Arrow controls overlay the swatch row and appear only when swatches overflow.
- Removed the scrollbar and kept the full palette visible when it fits.

## 1.9.22
- Added compact-screen colour swatch slider with previous/next arrow controls.
- Hides arrows when all swatches fit and removes the visible scrollbar.
- Desktop shows the full palette without slider controls.

## v1.9.22
- Kept the neon colour swatches on one horizontal line with horizontal scrolling on narrow screens.
- Showed “Apply to all” only when a selected line/icon has an individual colour override.
- Made the colour-name sticky note dismiss when the pointer leaves the palette or the user clicks elsewhere.
- Removed the colour-selection instruction paragraph.

## 1.9.18
- Removed the visible keyboard-shortcut instruction text from the designer interface at the user’s request. All keyboard accessibility controls and shortcuts remain functional.

## 1.9.18
- Improved designer keyboard accessibility: preview elements are keyboard-focusable and selectable with Enter/Space; arrow keys move the selected element, Shift+arrows move in larger increments, and Alt+arrows resize it.
- Added accessible labels and pressed states to font, colour, icon and size choices, plus keyboard instructions and visible focus styling.
- Kept native form controls and buttons keyboard-operable; pricing and order calculations are unchanged.

# Changelog

## 1.9.15
- Added automatic designer draft recovery using browser local storage. Changes are saved after edits, when the page is hidden, and when navigating away. On a normal designer visit, the latest valid draft from the last 30 days is restored automatically. Shared/preset URLs continue to take precedence.
- Kept manual Save/Load functionality and existing pricing/order behavior unchanged.


## v1.9.15 — 2026-12-03
- Added designer undo/redo history, keyboard nudging, local save/load and PNG preview download.
- Added homepage SEO links and four focused occasion/business landing pages.
- Added LocalBusiness structured data site-wide and FAQPage structured data to FAQs.
- Updated sitemap and cache-busting versions. Pricing logic and configured prices were not changed.

## v1.9.13 - 3 Dec 2026
- Outdoor Waterproof add-on is now 50% of the sign price (size base + letters + icon) instead of flat ₹999. Chain kit stays flat ₹199 and is not part of the 50%.
- Add-on checkbox shows the live rupee amount; WhatsApp message lists the calculated amount.

## v1.9.12 - 3 Dec 2026
- Removed Acrylic Table Stand add-on from the designer. Old links with mount=stand still open (the option is simply ignored).

## v1.9.11 - 3 Dec 2026
- Designer: Outdoor (IP65), Hanging Chain Kit and Acrylic Table Stand are now optional add-on checkboxes with their price shown. Chain kit and table stand are pick-one.
- Base sign includes indoor 12V neon, adapter and wall studs. Prices unchanged (outdoor +999, chain +199, stand +349).
- Old share links (?env=outdoor&mount=stand) still open correctly.

## v1.9.10 - 3 Dec 2026
- Real contact details added (WhatsApp/phone 9958657208, Lado Sarai address, email) in config.js and contact.html.
- All pages now load CSS/JS with the same ?v=1.9.10 version, so returning visitors never get a stale config.js.
- Removed dev leftovers from the package (tmp_*.py, CHANGELOG.md.tmp, .npmrc, images/logos/_removed).

## v1.9.9 - 3 Dec 2026
- Cut to Shape: a single line with 2 or more words (e.g. "Pankaj thakur") is now cut as ONE joined acrylic piece, the same way multiple lines are. Single words keep the tight cut.
- Applies to the preview, SVG/DXF/PDF export and the WhatsApp order text.

## v1.9.8 - 3 Dec 2026
- Dimensions now show the clear acrylic panel size (rectangle) instead of the letters: preview width/height labels, size cards and the WhatsApp order text.
- Rectangle acrylic = artwork + 0.5" clear margin on every side; Cut to Shape = bounding size of the cut outline.
- Pricing, size limits and exports unchanged.

## v1.9.7 - 3 Dec 2026
- Height-only stretch per text line (top/bottom middle handles), 0 to 20%.
- Stretched height counts towards the smallest-letter minimum; stroke thickness is compensated.
- Included in preview, acrylic outline, SVG/DXF/PDF export, share link and WhatsApp message. Pricing unchanged.

## v1.8.9 – 2 Dec 2026
- Refined the live neon preview with a softer, layered coloured bloom inspired by the Neon Mantra reference.
- Kept a crisp white tube centre while allowing each selected neon colour (including per-line colours) to control its own glow.
- Changed the preview stage to a charcoal/slate backdrop and softened the clear-acrylic panel tint for clearer colour contrast.
- Kept all font shapes, colour choices, sizing logic, pricing and exports unchanged.

## v1.8.8 – 2 Dec 2026
- Added explicit live manufacturing targets for Small (2.5"), Medium (3.3") and Large (4.2").
- Font/text measurements now enforce the selected tier's own smallest-letter target, scaling the complete design up only when required.
- Resize-handle minimum now follows the selected tier's physical target.
- Size cards explain the live minimum targets and whether the selected font/text needed automatic scaling.
- Updated CSS/JS cache-busting references and corrected site copy from 23 to 30 fonts.
- Pricing values and pricing formulas unchanged.

## v1.8.7
- Corrected the global minimum-letter configuration: the legacy 4-inch fallback no longer overrides the 2.5-inch Small target.
- Physical size calculations now wait for the selected custom font to load, preventing fallback-font glyph measurements from being used for customer-facing dimensions.
- Preserved the Small / Medium / Large 3:4:5 proportions and all existing prices and pricing formulas.
- Manufacturing limits for maximum width and height remain unchanged.

## v1.8.5 – 2 Dec 2026 (LATEST)
Manufacturing-focused size tiers.
- Renamed the smallest tier from Regular to Small; Small is now the default for new designs.
- Kept the 2.5-inch minimum smallest-character manufacturing threshold.
- Retained the existing 3:4:5 tier proportions, which target approximately 2.5-inch, 3.3-inch and 4.2-inch minimum character heights for Small, Medium and Large.
- Updated resize-floor logic so customers cannot shrink a text line below the minimum for the selected tier.
- Prices and pricing formulas are unchanged for later review.

## v1.8.4 – 2 Dec 2026 (LATEST)
Per-line and per-icon neon colours.
- Customers can select a line or icon directly in the preview, then choose a separate neon colour for that item.
- With no item selected, choosing a colour applies it to the entire sign and clears individual overrides.
- Added an “Apply to all” control to make the selected item's colour the sign-wide colour.
- Per-item colours are preserved in share links and included in the WhatsApp order summary.
- SVG and PDF factory exports retain each item's colour; DXF keeps its single NEON geometry layer for manufacturing workflows.

## v1.8.3 – 2 Dec 2026 (LATEST)
Default acrylic backing changed to Rectangle Acrylic.
- New designs start with Rectangle Acrylic selected instead of Cut to Shape.
- Customers can still select Cut to Shape manually.
- Explicit `board=` values in shared design links continue to be respected.

# Neonix site – version history

## v1.8.1 – 2 Dec 2026 (LATEST)
Reduced the customer-facing font picker from 63 options to 30 visually varied fonts.
- Kept the user's ten preferred fonts first, in the exact requested order: Freeflow, Harmonia, Vintage, Venetian, Acoustica, Segoe Script, NewCursive, Brittany Signature, Boarding and Greenworld.
- Followed with 8 visually distinct cursive fonts, 4 handwriting fonts, 4 bold/modern fonts and 4 uppercase/display fonts.
- Removed 33 options from the customer-facing picker to reduce choice overload.
- Retained all bundled font files as backups; this change only changes which fonts customers can select.
- Verified every one of the 30 selected font families has a matching local @font-face declaration and font file.

## v1.7.4 – 2 Dec 2026  (LATEST)
Bradley Hand ITC neon tube rendering refined.
- Supersamples the Bradley Hand preview at a minimum of 3x for smoother curves and cleaner edges, including at low preview zoom.
- Reduces overlapping glow layers to prevent noisy or doubled-looking halos.
- Keeps the crisp white tube contour and user-selected neon colour; no fixed colour is imposed.
- Other fonts and their rendering remain unchanged.


## v1.7.2 – 2 Dec 2026
Added Bradley Hand ITC to the custom neon designer.
- Bundled the supplied Bradley Hand ITC TTF locally and registered it for browser and canvas rendering.
- Added “Bradley Hand ITC” to the font picker; all existing fonts and designer controls remain unchanged.
- Updated asset cache versions and font counts from 22 to 23.

Latest version is at the top. The version number is also in `VERSION.txt`,
in the zip file name, and printed in the browser console (F12 > Console).

## v1.7.1 – 2 Dec 2026 
Live size cards (smallest letter rule reworked).
- Regular / Medium / Large cards now show the REAL size of that option for the current text and font, the same numbers as the preview, the label and the WhatsApp message.
- Regular is the smallest valid size: if the font's smallest letter would be under 2.5", all sizes are scaled up by the same factor (Regular : Medium : Large stay 3 : 4 : 5). Normal fonts are unchanged.
- No more automatic size jump, greyed-out cards or "beyond Large" sizes. A short note under the cards explains when sizes start bigger.
- Fixed: the selection label could show a smaller "smallest letter" than the summary after clicking a line.
- Prices are unchanged (still by size card). Price rules for bigger signs: to be decided.

## v1.7.0 – 2 Dec 2026  
Smallest letter must be at least 2.5".
- The smallest real letter of the typed text (e.g. the "a" in a script font, punctuation ignored) is measured in the current font.
- The line label shows it: "Line 1 · 13.8" tall · smallest letter 2.7"" (red if under the minimum).
- If the chosen size makes it smaller than 2.5", the sign moves up to the next size automatically (price follows the size). Smaller sizes are greyed out. If even the largest size is too small, the sign is enlarged.
- Dragging a line smaller stops when its smallest letter reaches the minimum (replaces the old 4" whole-line rule for text).
- Size cards, the summary line and the WhatsApp message show the smallest letter.
- Set the minimum in js/config.js: pricing.limits.minSmallestLetterIn (2.5). For one font only, add minLetterIn: 3 to that font (the higher value is used).

## v1.6.9 – 2 Dec 2026  
Merged outer outline only where it is needed.
- Cut to Shape now merges into one smooth outer outline ONLY for 2-3 lines, or text + icon.
- A single line / single word keeps the tight cut around the letters (as before v1.6.8).

## v1.6.8 – 2 Dec 2026  
Cut to Shape = one merged outer outline (no bridge strips).
- Lines, words and the icon are joined into ONE smooth outer cut line. Gaps are closed with a rounded outline.
- Inner outlines are removed: nothing is cut inside letters, the heart or the Om (the acrylic stays solid there).
- Same outline on the screen and in the SVG, PDF and DXF CUT layer (exactly one closed CUT loop).
- Rectangle Acrylic is unchanged.
- Text updated: hint under the backing dropdown and the WhatsApp message no longer mention bridges.
- NEON layer now lines up exactly with CUT (half-pixel offset fixed).

## v1.6.7 – 2 Dec 2026  
CorelDRAW import.
- SVG simplified (no comments / editor tags; one plain path per shape, groups CUT and NEON).
- New "Export PDF" button: vector PDF at real size (page = sign size). Use this in CorelDRAW if SVG will not import.

## v1.6.6 – 2 Dec 2026
Fix: "Export failed" when the site is opened from a folder (file://) with an icon on the sign.
- Icons are now also embedded in js/icons-data.js so the browser lets the export read them.
- If you replace or add an icon image, the embedded copy in js/icons-data.js must be regenerated too (ask me).
- Clearer message if the browser still blocks the export.

## v1.6.5 – 2 Dec 2026
Factory export for cutting and drawing.
- New buttons on the design page: "Export SVG" and "Export DXF" (under the order buttons).
- Files are real size in millimetres (1:1), two layers: CUT (red) = acrylic cut line, NEON (blue) = outline of the tube artwork (letters + icon).
- Cut to Shape exports the same outline the customer sees, including the acrylic bridges. Rectangle exports a rectangle with 4 mm rounded corners.
- The shapes are traced from the on-screen drawing at about 2200 px across (about 0.5-1 mm accuracy on large signs). Check on the first real job.
- File name: neonix-<text>.svg / .dxf. The SVG also carries a note with text, font, colour, icon and backing.

## v1.6.4 – 2 Dec 2026
Simpler backing, multi-line cut-to-shape.
- Backing options are now only: Cut to Shape and Rectangle Acrylic. Both are clear acrylic, no extra charge.
- Removed: Round / Halo, Gloss Black, Silver Mirror, Gold Mirror and the second dropdown. Old share links open with Cut to Shape + Clear.
- Rectangle acrylic now hugs the sign with an even slim border (tube thickness + small gap).
- Cut to Shape with 2-3 lines (or an icon apart from the text): separate parts are joined with a short acrylic bridge so the backing is one piece. Tiny marks (dot of an i) are ignored. The WhatsApp message notes "separate parts joined with acrylic bridge".
- Shop product names/descriptions and home/about/design page text no longer mention social icons or black/silver/gold/mirror acrylic. Product PHOTOS are unchanged.

## v1.6.3 – 2 Dec 2026
Hashtag icon redrawn as a clean neon tube (the old file had a dark square background that showed as a box).

## v1.6.2 – 2 Dec 2026
All social media icons removed from the icon picker (Instagram and YouTube were the last two).
- Icons now: Heart, Om, Diya, Star, Hashtag #.
- The three shop products that used Instagram / YouTube icons now open in the designer with no icon.
  Their product photos (images/signs/) still show social icons - replace the photos if you want.
- Old files are in images/logos/_removed/.

## v1.6.1 – 2 Dec 2026
Icon set rebuilt for Delhi NCR customers.
- New icons (single-line neon tube style, crisp edges): Heart, Om, Diya (Diwali lamp), Star.
- Removed from the picker: TikTok (still banned in India), Facebook, Snapchat, Twitter/X, Pinterest.
  The old files are kept in images/logos/_removed/ - to bring one back, move the file up one folder and
  add a line for it in js/config.js -> icons.
- Kept: Hashtag, Instagram, YouTube (used by the wedding / cafe / creator presets).
- Old share links that used a removed icon open with no icon.
- Ganesh and Ik Onkar are not included yet (they need proper artwork / a community check).
- Price unchanged (icon is still the flat add-on).

## v1.6.0 – 2 Dec 2026
Neon Mantra-style line editor on the design page.
- Click / tap a line (or the icon) in the preview to select it: blue box with 4 corner handles.
  Drag to move it, drag a corner to resize it. Works with mouse and touch.
- Each line has its own size. Selected line shows its real height in inches.
- Left / centre / right alignment buttons under the text box.
- Line spacing buttons (pill on top of the preview on desktop, buttons under the text box on phones).
- "Reset layout" link puts everything back to the automatic layout.
- Limits (edit in js/config.js -> pricing.limits): smallest letter height 4", largest sign 120" x 72".
  A short note appears when a limit is reached.
- Size is now measured from the drawn sign (width x height of all lines together), live under the preview.
  The size cards still use the old width formula for the default layout. PRICE IS UNCHANGED (still size + characters).
- Share link and WhatsApp message now carry the layout (line heights, alignment, adjusted layout).
- Whole sign (cut-out, glow, tube, outline) is drawn on one canvas at screen resolution - always sharp.
- Default line spacing is tighter and the same for every font. Text box shows 3 lines.
- Files changed: design.html, js/designer.js, js/config.js, css/styles.css

## v1.5.0 – 2 Dec 2026
- Tube, glow and outline are now all drawn together on one canvas, so the outline can never drift
  away from the neon text on any font or computer (fixes the Andasia / Windows misalignment).
- Sign is exactly centred in the preview on phone and desktop (checked from real screenshots, within 3px).
  The size label no longer pushes the sign upwards or touches it.
- Desktop/laptop: removed the empty left/right margins - the preview is much wider and taller.
- Phone: tool strip moved to a horizontal bar at the top-left so it never covers the sign;
  sign can use the full preview width.
- Files changed: js/designer.js, css/styles.css

## v1.4.0 – 2 Dec 2026
- Outline thinner and sharper: 1px line (was 1.5px), tighter gap to the tube, lighter fill.
- Fix: sign was ~6px off-centre because the empty hidden icon still took up flex space.
- Sign is now centred by its real visible shape (script tails/swashes no longer pull it off-centre).
- Phone layout like Neon Mantra: much bigger sign, price top-right, tool strip on the left
  (light on/off, zoom in, zoom out, fit), size label on the bottom edge, sticky bottom bar with
  total price + "Order on WhatsApp".
- Files changed: js/designer.js, css/styles.css, design.html

## v1.3.0 – 2 Dec 2026
- Fix: outline (cut-out) now centred on the neon text for all 22 fonts and multi-line text.
  It uses each font's real baseline instead of a generic one.
- Page links bumped to ?v=1.3.0 so browsers load the new files instead of cached ones.

## v1.2.0 – 2 Dec 2026
- Fix: outline was drawn in a fallback font on first page load, before the neon font had loaded.
  The preview now waits for the selected font and redraws.

## v1.1.0 – 2 Dec 2026
- Sharp Neon-Mantra-style outline: thin 1.5px light-grey line on its own layer above the glow.
- Outline drawn at full screen resolution (no blur on phones/retina/zoom).
- Tighter gap between tube and outline.
- Files changed: js/designer.js, css/styles.css

## v1.0.0 – original upload
- Original site (outline was soft and under the glow).

## v1.8.6
- Changed the new-design default preview wording from “Good Vibes” to “Your Text”.
- Shared design links with an explicit text parameter continue to load their saved wording.
