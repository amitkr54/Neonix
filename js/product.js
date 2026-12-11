/**
 * Neonix — product page interactions (v2.1.3)
 * Size + colour pickers, gallery views, wishlist hearts, WhatsApp message updates,
 * sticky mobile price bar and mobile "More" shortcut.
 * Cart wiring stays in js/cart.js and reads the hidden #sp-size / #sp-colour selects.
 */
(function () {
  "use strict";

  const product = document.querySelector(".pdp");
  if (!product) return;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]));

  // Standard neon-flex palette shown on every product page. Product-specific
  // combination colours are kept after these, so no catalogue data is lost.
  const NEON_PALETTE = [
    { label: "White", css: "#f4f6ff" },
    { label: "Pink", css: "#ff2ea6" },
    { label: "Green", css: "#2ed36b" },
    { label: "Blue", css: "#2587ff" },
    { label: "Purple", css: "#8b3dff" },
    { label: "Orange", css: "#ff8a00" },
    { label: "Ice blue", css: "#65c8ff" },
    { label: "Warm white", css: "#ffe3b3" },
    { label: "Red", css: "#ff2f45" },
    { label: "Yellow", css: "#ffc400" },
  ];
  const CUSTOM_GRADIENT = "conic-gradient(from 20deg,#ff2ea6,#ffd166,#25d366,#00d9ff,#8b3dff,#ff2ea6)";

  const colourWrap = $(".pdp-colours", product);
  const colourSelect = document.getElementById("sp-colour");
  const stage = $(".pdp-stage");
  // Multi-colour designs (e.g. blue headphones + pink text) must not offer a single-colour picker.
  // A page is multi-colour when .pdp has data-colour-mode="multi", or its photo is in this list.
  const MULTI_COLOUR_PRODUCTS = ["always-and-forever", "chill-zone", "gamer-zone", "good-night", "home-sweet-home"];
  const firstImgSrc = (($(".pdp-main-img", product) || {}).getAttribute ? $(".pdp-main-img", product).getAttribute("src") : "") || "";
  // MASTER SWITCH: true = no colour picker and no colour preview slider on any product page.
  // Set to false to bring the colour options back for single-colour signs.
  const HIDE_COLOUR_OPTIONS = true;
  const FIXED_COLOUR = "Warm white";   // colour of the photo that is shown while colours are hidden
  const isMultiColour = HIDE_COLOUR_OPTIONS || product.dataset.colourMode === "multi" ||
    MULTI_COLOUR_PRODUCTS.some((name) => firstImgSrc.indexOf(name) !== -1);
  const title = (product.querySelector("h1")?.textContent || "Neonix LED Neon Sign").trim();
  const sizeSelect = document.getElementById("sp-size");
  const sizeButtons = $$(".pdp-size-option", product);

  function isMix(label) {
    return /&|,|\/|\+|\band\b/i.test(label) || /multi|custom combination/i.test(label);
  }

  function paletteMatch(label) {
    const low = String(label || "").toLowerCase().trim();
    if (!low || isMix(low)) return "";
    if (low.includes("ice blue") || low.includes("light blue") || low.includes("cyan")) return "Ice blue";
    if (low.includes("cool white")) return "White";
    if (low.includes("warm white")) return "Warm white";
    if (low.includes("hot pink") || low.includes("soft pink") || low === "pink") return "Pink";
    if (low.includes("emerald") || low === "green") return "Green";
    if (low.includes("golden") || low.includes("yellow") || low === "gold") return "Yellow";
    if (low.includes("saffron") || low.includes("orange")) return "Orange";
    if (low.includes("purple")) return "Purple";
    if (low.includes("red")) return "Red";
    if (low.includes("blue")) return "Blue";
    if (low.includes("white")) return "White";
    return "";
  }

  function swatchCss(label) {
    if (/custom|multi/i.test(label)) return CUSTOM_GRADIENT;
    const direct = NEON_PALETTE.find((item) => item.label.toLowerCase() === String(label).toLowerCase());
    if (direct) return direct.css;
    if (!isMix(label)) return "#7c8091";
    const parts = String(label).split(/\s*(?:&|,|\/|\band\b)\s*/i).filter(Boolean);
    const hexes = parts.map((part) => {
      const match = paletteMatch(part);
      return NEON_PALETTE.find((item) => item.label === match)?.css;
    }).filter(Boolean);
    if (hexes.length >= 3) return "conic-gradient(from 20deg," + hexes.join(",") + "," + hexes[0] + ")";
    if (hexes.length === 2) return "linear-gradient(135deg," + hexes[0] + " 0 50%," + hexes[1] + " 50% 100%)";
    return "#7c8091";
  }

  function buildColourPicker(selectedValue) {
    if (!colourSelect || !colourWrap) return;
    if (isMultiColour) {
      // colour is fixed by the design: keep a single hidden value so cart / WhatsApp say "As shown"
      colourSelect.innerHTML = '<option value="As shown" selected>As shown</option>';
      colourWrap.innerHTML = "";
      const step = colourWrap.closest(".pdp-step");
      if (step) step.hidden = true;
      return;
    }
    const existing = Array.from(colourSelect.options).map((option) => option.textContent.trim()).filter(Boolean);
    const final = [];
    const seen = new Set();
    const add = (label) => {
      const key = String(label).toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      final.push(label);
    };

    // Only the ten standard neon colours (no RGB / combination swatch).
    NEON_PALETTE.forEach((item) => add(item.label));

    let activeLabel = selectedValue || final[0];
    const normalised = paletteMatch(activeLabel);
    if (normalised) activeLabel = normalised;
    if (!final.includes(activeLabel)) activeLabel = final[0];

    colourSelect.innerHTML = final.map((label) =>
      '<option value="' + esc(label) + '"' + (label === activeLabel ? " selected" : "") + ">" + esc(label) + "</option>"
    ).join("");

    colourWrap.innerHTML = final.map((label) =>
      '<button type="button" class="pdp-colour' + (label === activeLabel ? " is-active" : "") +
      '" data-value="' + esc(label) + '" style="--dot:' + swatchCss(label) + '" aria-label="' + esc(label) +
      '" title="' + esc(label) + '" aria-pressed="' + (label === activeLabel) + '"></button>'
    ).join("");
  }

  buildColourPicker(colourSelect ? colourSelect.value : "");
  const colourButtons = $$(".pdp-colour", product);
  const priceOutputs = $$("[data-pdp-price]");
  const sizeOutputs = $$("[data-pdp-size-label]");
  const stickyPrice = $("[data-pdp-sticky-price]");
  const stickySize = $("[data-pdp-sticky-size]");
  const colourOutput = $("[data-pdp-colour-label]");
  const waLinks = $$("[data-pdp-whatsapp]");

  function rupees(value) {
    return "\u20B9" + Math.round(Number(value) || 0).toLocaleString("en-IN");
  }

  function activeSize() {
    return sizeButtons.find((btn) => btn.classList.contains("is-active")) || sizeButtons[0];
  }

  function activeColour() {
    return colourButtons.find((btn) => btn.classList.contains("is-active")) || colourButtons[0];
  }

  const waNumber = (() => {
    const href = waLinks[0]?.getAttribute("href") || "";
    const match = href.match(/wa\.me\/(?:%2B|\+)?(\d+)/i);
    return match ? match[1] : "919958657208";
  })();

  function syncWhatsApp() {
    const size = activeSize();
    const colour = activeColour();
    if (!size || !waLinks.length) return;

    const sizeLabel = size.dataset.sizeLabel || size.querySelector("strong")?.textContent.trim() || "Selected size";
    const dimensions = size.dataset.dimensions || "";
    const sizeText = size.dataset.value === "custom"
      ? "Custom size"
      : sizeLabel + (dimensions ? " (" + dimensions + ")" : "");
    const colourText = colour?.dataset.value || (colourSelect ? colourSelect.value : "As shown");
    const message = "Hi Neonix, I am interested in the " + title + ". Size: " + sizeText +
      ". Colour: " + colourText + ". Please share the price, mockup and delivery details.";
    const href = "https://wa.me/" + waNumber + "?text=" + encodeURIComponent(message);
    waLinks.forEach((link) => { link.href = href; });
  }

  function selectSize(button) {
    if (!button) return;
    sizeButtons.forEach((btn) => {
      const isActive = btn === button;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    const value = button.dataset.value || "";
    if (sizeSelect && value) {
      sizeSelect.value = value;
      sizeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const rawPrice = Number(button.dataset.price || 0);
    const label = button.dataset.sizeLabel || button.querySelector("strong")?.textContent.trim() || "Size";
    const isCustom = value === "custom" || !rawPrice;

    priceOutputs.forEach((el) => {
      el.textContent = isCustom ? "Custom size" : rupees(rawPrice);
    });
    sizeOutputs.forEach((el) => {
      el.textContent = isCustom ? "Request quote" : label + " Size";
    });

    if (stickyPrice) stickyPrice.textContent = isCustom ? "Custom" : rupees(rawPrice);
    if (stickySize) stickySize.textContent = isCustom ? "Request quote" : label + " Size";

    syncWhatsApp();
    updateSizeTag();
    const cur = activeColour();
    if (cur) showNeonImage(cur.dataset.value);
    else if (HIDE_COLOUR_OPTIONS) showNeonImage(activeNeonLabel);
  }

  // ---- Real neon-colour previews -------------------------------------------
  // For every palette colour we look for "<product-image>-<slug>.jpg" next to the
  // main photo (e.g. sweet-dreams-neon-sign-pink.jpg). When those files exist the
  // main window, the view thumbnails and the colour strip all show the sign lit in
  // that colour. If they don't exist, we fall back to size-only "<name>-small|large.jpg".
  const ORIG_COLOUR = "__orig__";
  let activeNeonLabel = FIXED_COLOUR;
  const mainImg = $(".pdp-main-img", product);
  const gallery = $(".pdp-gallery", product);
  const slugOf = (label) => String(label).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const baseSrc = mainImg ? (mainImg.getAttribute("src") || "") : "";
  const withSuffix = (suffix) => baseSrc.replace(/\.(jpe?g|png|webp)(\?.*)?$/i, (_, ext, qs) => suffix + "." + ext + (qs || ""));
  const neonThumb = (label) => withSuffix("-" + slugOf(label) + "-thumb");
  const neonSrc = (label) => label === ORIG_COLOUR ? baseSrc : withSuffix("-" + slugOf(label));
  const neonReady = {};   // "label|size" -> true when its image loaded
  let neonImagesOn = false;
  const sizeKey = () => {
    const v = (activeSize() && activeSize().dataset.value) || "medium";
    return v === "small" || v === "large" ? v : "medium";   // custom -> medium picture
  };
  // medium = "<name>-<colour>.jpg" (or original), small/large = "<name>-<colour>-small|large.jpg" (or "<name>-small|large.jpg")
  const neonSrcSized = (label, size) => {
    if (label === ORIG_COLOUR) return size === "medium" ? baseSrc : withSuffix("-" + size);
    return size === "medium" ? neonSrc(label) : withSuffix("-" + slugOf(label) + "-" + size);
  };

  function loadNeonImage(label, size) {
    size = size || "medium";
    const key = label + "|" + size;
    return new Promise((resolve) => {
      if (neonReady[key] !== undefined) return resolve(neonReady[key]);
      const probe = new Image();
      probe.onload = () => { neonReady[key] = true; resolve(true); };
      probe.onerror = () => { neonReady[key] = false; resolve(false); };
      probe.src = neonSrcSized(label, size);
    });
  }

  // Small pill on the photo that tells the real size of the sign being shown.
  let sizeTag = null;
  function updateSizeTag() {
    if (!stage) return;
    if (!sizeTag) {
      sizeTag = document.createElement("div");
      sizeTag.className = "pdp-size-tag";
      sizeTag.setAttribute("aria-live", "polite");
      stage.appendChild(sizeTag);
    }
    const s = activeSize();
    if (!s) return;
    const dims = s.dataset.dimensions || "";
    sizeTag.textContent = s.dataset.value === "custom"
      ? "Custom size \u00B7 preview shown at Medium"
      : (s.dataset.sizeLabel || "") + (dims ? " \u00B7 " + dims : "");
  }

  function showNeonImage(label) {
    if (!mainImg || !neonImagesOn) return;
    const size = sizeKey();
    loadNeonImage(label, size).then((ok) => {
      const use = ok ? size : "medium";
      if (!neonReady[label + "|" + use]) return;
      const src = neonSrcSized(label, use);
      if (mainImg.getAttribute("src") !== src) {
        mainImg.classList.add("is-swapping");
        window.setTimeout(() => {
          mainImg.setAttribute("src", src);
          mainImg.alt = label === ORIG_COLOUR
            ? title + ", " + use + " size"
            : title + " in " + label + " neon, " + use + " size";
          $$(".pdp-thumb img", product).forEach((img) => img.setAttribute("src", neonSrc(label)));
          mainImg.classList.remove("is-swapping");
        }, 120);
      }
      // warm the other sizes of this colour so the next size click is instant
      ["small", "medium", "large"].forEach((sz) => loadNeonImage(label, sz));
    });
    updateSizeTag();
    $$(".pdp-neon-chip", product).forEach((chip) => {
      const on = chip.dataset.value === label;
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", String(on));
      if (on && chip.parentElement) {
        const t = chip.parentElement;
        const left = chip.offsetLeft - (t.clientWidth - chip.offsetWidth) / 2;
        t.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      }
    });
  }

  function buildNeonStrip() {
    if (HIDE_COLOUR_OPTIONS) {
      // no colour slider: always show the full sign (hide zoomed thumbs) and use default-colour or size-only photos if present
      if (!gallery || !baseSrc) return;
      gallery.classList.add("has-neon-images");
      updateSizeTag();
      loadNeonImage(FIXED_COLOUR, "medium").then((ok) => {
        if (ok) {
          activeNeonLabel = FIXED_COLOUR;
          neonImagesOn = true;
          showNeonImage(FIXED_COLOUR);
          return;
        }
        loadNeonImage(ORIG_COLOUR, "small").then((hasSizeOnly) => {
          if (!hasSizeOnly) return;
          activeNeonLabel = ORIG_COLOUR;
          neonReady[ORIG_COLOUR + "|medium"] = true;
          neonImagesOn = true;
          showNeonImage(ORIG_COLOUR);
        });
      });
      return;
    }
    if (isMultiColour || !gallery || !baseSrc) return;
    const labels = colourButtons.map((b) => b.dataset.value);
    Promise.all(labels.map((l) => loadNeonImage(l, "medium"))).then((results) => {
      const ok = labels.filter((_, i) => results[i]);
      if (!ok.length) return;                       // no neon images for this product
      neonImagesOn = true;
      gallery.classList.add("has-neon-images");

      const strip = document.createElement("div");
      strip.className = "pdp-neon-strip";
      strip.innerHTML =
        '<p class="pdp-neon-strip-title">All neon colours <span>tap to preview</span></p>' +
        '<div class="pdp-neon-slider">' +
        '<button type="button" class="pdp-neon-arrow is-prev" aria-label="Previous colours" hidden>&#8249;</button>' +
        '<div class="pdp-neon-chips" role="group" aria-label="Preview sign in each neon colour">' +
        ok.map((label) =>
          '<button type="button" class="pdp-neon-chip" data-value="' + esc(label) + '" aria-pressed="false" aria-label="' +
          esc(label) + ' neon preview" title="' + esc(label) + '">' +
          '<span class="pdp-neon-thumb"><img src="' + esc(neonThumb(label)) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + esc(neonSrc(label)) + '\'"></span>' +
          '<span>' + esc(label) + "</span></button>"
        ).join("") + "</div>" +
        '<button type="button" class="pdp-neon-arrow is-next" aria-label="More colours">&#8250;</button></div>';
      const note = $(".pdp-preview-note", gallery);
      gallery.insertBefore(strip, note || null);

      $$(".pdp-neon-chip", strip).forEach((chip) => {
        chip.addEventListener("click", () => {
          const match = colourButtons.find((b) => b.dataset.value === chip.dataset.value);
          if (match) selectColour(match, true);
        });
      });
      // slider arrows + edge state
      const track = $(".pdp-neon-chips", strip);
      const prev = $(".is-prev", strip), next = $(".is-next", strip);
      const slider = $(".pdp-neon-slider", strip);
      const updateArrows = () => {
        const max = track.scrollWidth - track.clientWidth - 2;
        prev.hidden = track.scrollLeft <= 2;
        next.hidden = track.scrollLeft >= max;
        slider.classList.toggle("fade-l", !prev.hidden);
        slider.classList.toggle("fade-r", !next.hidden);
      };
      const step = () => Math.max(160, track.clientWidth * 0.8);
      prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
      next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
      track.addEventListener("scroll", updateArrows, { passive: true });
      window.addEventListener("resize", updateArrows);
      updateArrows();

      const current = activeColour();
      if (current) showNeonImage(current.dataset.value);
    });
  }

  let colourWash = null;
  function updateColourPreview(button) {
    if (!stage) return;
    if (!colourWash) {
      colourWash = document.createElement("div");
      colourWash.className = "pdp-colour-preview";
      stage.insertBefore(colourWash, stage.querySelector(".pdp-heart") || null);
    }
    const label = button?.dataset.value || "";
    const preview = swatchCss(label);
    colourWash.style.setProperty("--pdp-preview", preview);
    $(".pdp-gallery", product)?.style.setProperty("--pdp-preview", preview);
    colourWash.classList.toggle("is-custom", /custom|multi/i.test(label) || isMix(label));
    colourWash.classList.toggle("is-white", label === "White" || label === "Warm white");
  }

  function selectColour(button, withPreview = true) {
    if (!button) return;
    colourButtons.forEach((btn) => {
      const isActive = btn === button;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    const value = button.dataset.value || "";
    if (colourSelect && value) {
      colourSelect.value = value;
      colourSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (colourOutput) colourOutput.textContent = value;
    if (withPreview) updateColourPreview(button);
    showNeonImage(value);

    syncWhatsApp();
  }

  // Initialise from the prerendered active state, falling back to the native select value.
  const initialSize =
    activeSize() ||
    sizeButtons.find((btn) => btn.dataset.value === (sizeSelect?.value || "")) ||
    sizeButtons[0];
  if (initialSize) selectSize(initialSize);

  const initialColour =
    activeColour() ||
    colourButtons.find((btn) => btn.dataset.value === (colourSelect?.value || "")) ||
    colourButtons[0];
  if (initialColour) selectColour(initialColour, false);

  buildNeonStrip();

  const previewNote = $(".pdp-preview-note", product);
  if (previewNote) {
    previewNote.textContent = isMultiColour
      ? "Colours are as shown in the photo. Want different colours? Message us on WhatsApp and we will confirm them in your digital mockup."
      : "Select a colour to preview the neon shade. Final colour, size and acrylic finish are confirmed in your digital mockup.";
  }

  sizeButtons.forEach((btn) => {
    btn.addEventListener("click", () => selectSize(btn));
  });
  colourButtons.forEach((btn) => {
    btn.addEventListener("click", () => selectColour(btn, true));
  });

  // Gallery views (same photograph cropped to detail views — no invented product shots).
  const thumbs = $$(".pdp-thumb");
  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const view = thumb.dataset.view || "full";
      if (stage) stage.dataset.view = view;
      thumbs.forEach((item) => {
        const isActive = item === thumb;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
    });
  });

  // Wishlist (stored locally; used by the product heart and related-design hearts)
  const WISHLIST_KEY = "neonix_wishlist_v1";
  function loadWishlist() {
    try {
      const parsed = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  function saveWishlist(items) {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
    } catch {
      /* storage can be unavailable in private modes */
    }
  }

  let toast;
  let toastTimer;
  function showToast(message) {
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "pdp-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
  }

  $$("[data-wishlist-id]").forEach((heart) => {
    const id = heart.dataset.wishlistId;
    if (!id) return;
    let saved = loadWishlist().includes(id);
    heart.setAttribute("aria-pressed", String(saved));

    heart.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const items = loadWishlist();
      saved = items.includes(id);
      const next = saved ? items.filter((item) => item !== id) : items.concat(id);
      saveWishlist(next);
      saved = !saved;
      heart.setAttribute("aria-pressed", String(saved));
      showToast(saved ? "Saved to your wishlist" : "Removed from your wishlist");
    });
  });

  // Mobile "More" opens the existing site drawer.
  const moreButton = $("[data-pdp-more]");
  moreButton?.addEventListener("click", () => {
    document.getElementById("menu-toggle")?.click();
  });
})();
