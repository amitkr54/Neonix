/**
 * Neonix — Shopping Cart & Online Checkout (Cashfree primary, Razorpay optional)
 */
(function () {
  "use strict";

  const STORAGE_KEY = "neonix_cart_v1";
  const PENDING_ORDER_KEY = "neonix_pending_order_v1";
  const C = window.NEON_CONFIG || {};
  const MAX_PREVIEW_DATA_URL = 340000;
  const MAX_FACTORY_PDF_DATA_URL = 1600000;
  const NEON_COLOR_HEX = {
    "warm white": "#FFCC7A",
    "cool white": "#F4F7FF",
    white: "#FDFFFF",
    "hot pink": "#E80A80",
    pink: "#E80A80",
    "ice blue": "#63C0D3",
    "light blue": "#63C0D3",
    blue: "#0000FF",
    "royal blue": "#0000FF",
    green: "#029A47",
    "emerald green": "#3DDC84",
    purple: "#835098",
    orange: "#EF7A1E",
    red: "#E31E23",
    yellow: "#FFEE01",
    "golden yellow": "#FFD84A",
  };

  function sanitizePreview(value) {
    if (typeof value !== "string") return "";
    const raw = value.trim();
    if (!raw || raw.length > MAX_PREVIEW_DATA_URL) return "";
    return /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(raw) ? raw : "";
  }

  function sanitizeFactoryPdf(value) {
    if (typeof value !== "string") return "";
    const raw = value.trim();
    if (!raw || raw.length > MAX_FACTORY_PDF_DATA_URL) return "";
    return /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(raw) ? raw : "";
  }

  function previewFromCanvas(canvas) {
    if (!canvas || !canvas.width || !canvas.height) return "";
    try {
      const make = (maxDim, quality) => {
        const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
        const w = Math.max(1, Math.round(canvas.width * scale));
        const h = Math.max(1, Math.round(canvas.height * scale));
        const out = document.createElement("canvas");
        out.width = w;
        out.height = h;
        const g = out.getContext("2d");
        if (!g) return "";
        const bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#15121f");
        bg.addColorStop(0.55, "#0c0b14");
        bg.addColorStop(1, "#07070d");
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.drawImage(canvas, 0, 0, w, h);
        return out.toDataURL("image/jpeg", quality);
      };
      let url = make(1100, 0.82);
      if (url.length > MAX_PREVIEW_DATA_URL) url = make(900, 0.78);
      if (url.length > MAX_PREVIEW_DATA_URL) url = make(700, 0.72);
      return url.length <= MAX_PREVIEW_DATA_URL ? sanitizePreview(url) : "";
    } catch {
      return "";
    }
  }

  function colorHexFor(name) {
    const key = String(name || "").trim().toLowerCase();
    if (NEON_COLOR_HEX[key]) return NEON_COLOR_HEX[key];
    const match = (C.colors || []).find((c) => String(c.name || "").toLowerCase() === key);
    return match && match.hex ? match.hex : "#FFCC7A";
  }

  function customTextPreviewDataUrl({ customText, color }) {
    const text = String(customText || "").trim();
    if (!text) return "";
    try {
      const W = 1000;
      const H = 640;
      const out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      const g = out.getContext("2d");
      if (!g) return "";
      const hex = colorHexFor(color);
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#15121f");
      bg.addColorStop(0.55, "#0c0b14");
      bg.addColorStop(1, "#07070d");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      const fam = '"RomanceDelighterBold", "DancingScriptSemiBold", "Segoe Script", cursive';
      const maxTextWidth = W * 0.82;
      const words = text.split(/\s+/).filter(Boolean);
      const setFont = (size) => {
        g.font = `700 ${size}px ${fam}`;
      };
      const wrapAt = (size) => {
        setFont(size);
        if (text.length <= 18 && g.measureText(text).width <= maxTextWidth) return [text];
        const result = [];
        let line = "";
        words.forEach((word) => {
          const candidate = line ? `${line} ${word}` : word;
          if (g.measureText(candidate).width <= maxTextWidth || !line) {
            line = candidate;
          } else {
            result.push(line);
            line = word;
          }
        });
        if (line) result.push(line);
        return result.slice(0, 3);
      };
      let fontSize = 54;
      let lines = [text];
      for (let size = 160; size >= 54; size -= 6) {
        setFont(size);
        const candidateLines = wrapAt(size);
        const widest = Math.max(...candidateLines.map((line) => g.measureText(line).width));
        const totalHeight = candidateLines.length * size * 1.18;
        fontSize = size;
        lines = candidateLines;
        if (widest <= maxTextWidth && totalHeight <= H * 0.62) break;
      }
      setFont(fontSize);
      const lineHeight = fontSize * 1.18;
      const startY = H / 2 - ((lines.length - 1) * lineHeight) / 2;
      g.textAlign = "center";
      g.textBaseline = "middle";
      lines.forEach((line, index) => {
        const y = startY + index * lineHeight;
        g.save();
        g.shadowColor = hex;
        g.shadowBlur = 52;
        g.fillStyle = hex;
        g.fillText(line, W / 2, y);
        g.shadowBlur = 26;
        g.fillText(line, W / 2, y);
        g.restore();
        g.save();
        g.globalAlpha = 0.66;
        g.fillStyle = "#ffffff";
        g.fillText(line, W / 2, y);
        g.restore();
      });
      g.save();
      g.globalAlpha = 0.72;
      g.font = "500 24px Arial, sans-serif";
      g.fillStyle = "#d1d5db";
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.fillText("Custom wording preview \u00b7 Neonix", W / 2, H - 38);
      g.restore();
      let url = out.toDataURL("image/jpeg", 0.82);
      if (url.length > MAX_PREVIEW_DATA_URL) url = out.toDataURL("image/jpeg", 0.72);
      return url.length <= MAX_PREVIEW_DATA_URL ? sanitizePreview(url) : "";
    } catch {
      return "";
    }
  }

  function rupees(n) {
    return "\u20B9" + Math.round(Number(n) || 0).toLocaleString("en-IN");
  }

  function savePendingOrder(order) {
    try {
      sessionStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(order));
    } catch {
      /* ignore storage errors */
    }
  }

  function loadPendingOrder() {
    try {
      const raw = sessionStorage.getItem(PENDING_ORDER_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function clearPendingOrder() {
    try {
      sessionStorage.removeItem(PENDING_ORDER_KEY);
    } catch {
      /* ignore storage errors */
    }
  }

  function newOrderRef() {
    const random =
      window.crypto && typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID().replace(/-/g, "").slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    return `NX-${Date.now().toString(36).toUpperCase()}-${String(random).toUpperCase()}`;
  }

  function siteOrigin() {
    return /^https?:/.test(location.origin)
      ? location.origin
      : String(C.domain || "https://neon.signageworks.in").replace(/\/$/, "");
  }

  function waLink(message) {
    return `https://wa.me/${encodeURIComponent(C.whatsapp || "919958657208")}?text=${encodeURIComponent(message)}`;
  }

  function shipToLine(customer) {
    const parts = [customer?.address, customer?.city, customer?.state].filter(Boolean);
    const pin = customer?.pin ? ` - ${customer.pin}` : "";
    return parts.length ? `${parts.join(", ")}${pin}` : "";
  }

  function orderSummaryLines(order) {
    const baseOrigin = siteOrigin();
    return (Array.isArray(order?.items) ? order.items : [])
      .map((it) => {
        let itemUrl = "";
        try {
          const parsed = new URL(String(it.url || ""), baseOrigin + "/");
          if (parsed.origin === baseOrigin) itemUrl = parsed.href;
        } catch {
          itemUrl = "";
        }
        let previewUrl = "";
        try {
          if (it.image) previewUrl = new URL(it.image.split("?")[0], baseOrigin + "/").href;
        } catch {
          previewUrl = "";
        }
        const isDesigner = /\/custom-neon-sign\.html(?:\?|$)/.test(itemUrl);
        const isCustomPackage = /\/custom-neon-package\.html(?:\?|$)/.test(itemUrl);
        let linkLine = "";
        if (isDesigner) linkLine = `\n  Design: ${itemUrl}`;
        else if (isCustomPackage) linkLine = `\n  Product: ${itemUrl}`;
        else if (previewUrl) linkLine = `\n  Preview: ${previewUrl}`;
        return `• ${it.name} (${it.size}, ${it.color}${it.customText ? `, Text: ${it.customText}` : ""}) × ${it.qty} = ${rupees(it.price * it.qty)}${linkLine}`;
      })
      .join("\n");
  }

  function orderWhatsAppMessage(order, paymentId, status) {
    const customer = order?.customer || {};
    const mode = order?.mode || "full";
    const total = Number(order?.grandTotal ?? order?.payable ?? 0);
    const paid = Number(order?.payable ?? total);
    const balance = mode === "advance50" ? Number(order?.halfBal ?? Math.max(0, total - paid)) : 0;
    const summary = orderSummaryLines(order);
    const shipLine = shipToLine(customer);
    const lines = [];

    lines.push(
      `Order ${order?.orderRef || ""}${paymentId ? ` (Payment ${paymentId})` : ""}${status ? ` - ${status}` : ""}`
    );
    if (summary) lines.push(summary);
    lines.push(`Total: ${rupees(total)} (${mode === "advance50" ? "50% advance" : "100% online"})`);
    lines.push(`Paid now: ${rupees(paid)}`);
    if (mode === "advance50") lines.push(`Balance on delivery: ${rupees(balance)}`);
    if (shipLine) lines.push(`Ship to: ${[customer.name, customer.phone, shipLine].filter(Boolean).join(", ")}`);
    if (customer.location) lines.push(`Location: ${customer.location}`);
    return lines.join("\n");
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      try {
        const slim = items.map((item) => {
          if (!item || !item.preview) return item;
          const { preview, ...rest } = item;
          return rest;
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        try {
          const minimal = items.map((item) => {
            if (!item || (!item.preview && !item.factoryPdf)) return item;
            const { preview, factoryPdf, ...rest } = item;
            return rest;
          });
          localStorage.setItem(STORAGE_KEY, JSON.stringify(minimal));
        } catch {
          /* ignore quota errors */
        }
      }
    }
    updateBadge();
  }

  function count() {
    return loadCart().reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
  }

  function subtotal() {
    return loadCart().reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
  }

  function addItem(item) {
    const items = loadCart();
    const preview = sanitizePreview(item.preview);
    const factoryPdf = sanitizeFactoryPdf(item.factoryPdf);
    const key = [item.id, item.size || "", item.color || "", item.customText || "", item.url || ""].join("|");
    const existing = items.find(
      (it) =>
        [it.id, it.size || "", it.color || "", it.customText || "", it.url || ""].join("|") === key
    );
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + (Number(item.qty) || 1);
      if (preview) existing.preview = preview;
      if (factoryPdf) existing.factoryPdf = factoryPdf;
    } else {
      items.push({
        id: item.id || item.name,
        name: item.name,
        price: Number(item.price) || 0,
        size: item.size || "Standard",
        color: item.color || "As shown",
        customText: item.customText || "",
        image: item.image || "images/logo-neon-og.jpg",
        url: item.url || location.pathname.split("/").pop() || "shop.html",
        preview,
        factoryPdf,
        qty: Number(item.qty) || 1,
      });
    }
    saveCart(items);
  }

  function setQty(index, delta) {
    const items = loadCart();
    if (!items[index]) return;
    items[index].qty = (Number(items[index].qty) || 1) + delta;
    if (items[index].qty <= 0) items.splice(index, 1);
    saveCart(items);
  }

  function removeItem(index) {
    const items = loadCart();
    items.splice(index, 1);
    saveCart(items);
  }

  function clear() {
    saveCart([]);
  }

  function updateBadge() {
    const badge = document.getElementById("cart-count");
    if (!badge) return;
    const total = count();
    badge.textContent = String(total);
    badge.hidden = total === 0;
  }

  function showToast(name) {
    let toast = document.getElementById("neonix-cart-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "neonix-cart-toast";
      toast.className = "cart-toast";
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span>Added <strong>${esc(name)}</strong> to cart</span> <a href="checkout.html">View Cart &amp; Checkout &rarr;</a>`;
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove("show"), 4000);
  }

  function wireProductPages() {
    // 1. .sp-detail pages
    const spDetail = document.querySelector(".sp-detail");
    if (spDetail) {
      const quoteWrap = spDetail.querySelector("[data-cart-actions]") || spDetail.querySelector(".sp-quote");
      const titleEl = spDetail.querySelector("h1");
      const imgEl = spDetail.querySelector(".sp-detail-img");
      const sizeEl = document.getElementById("sp-size");
      const colEl = document.getElementById("sp-colour");
      const customEl = document.getElementById("sp-custom-text");

      function readSpSelection() {
        const opt = sizeEl ? sizeEl.options[sizeEl.selectedIndex] : null;
        const rawPrice = opt ? Number(opt.getAttribute("data-price")) : 0;
        const sizeLabel = opt ? opt.text.split(/\s[\u2013-]\s/)[0].trim() : "Medium";
        const activeSizeBtn = spDetail.querySelector(".pdp-size-option.is-active");
        const dims = activeSizeBtn ? (activeSizeBtn.getAttribute("data-dimensions") || "").trim() : "";
        return {
          id: (location.pathname.split("/").pop() || "sign").replace(".html", ""),
          name: titleEl ? titleEl.textContent.trim() : "Neonix LED Neon Sign",
          price: rawPrice,
          size: dims ? `${sizeLabel} (${dims})` : sizeLabel,
          color: colEl ? colEl.value : "As shown",
          customText: customEl ? customEl.value.trim() : "",
          image: imgEl ? imgEl.getAttribute("src") : "",
          url: location.pathname.split("/").pop() || "shop.html",
        };
      }

      function readSpSelectionWithPreview() {
        const item = readSpSelection();
        if (item.customText) item.preview = customTextPreviewDataUrl(item);
        return item;
      }

      if (quoteWrap && !quoteWrap.querySelector(".js-add-cart")) {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-primary btn-pill js-add-cart";
        addBtn.textContent = "Add to Cart";

        const buyBtn = document.createElement("button");
        buyBtn.type = "button";
        buyBtn.className = "btn btn-cyan btn-pill js-buy-now";
        buyBtn.textContent = "Buy Now";

        quoteWrap.append(addBtn);
        quoteWrap.append(buyBtn);

        function syncDisabled() {
          const sel = readSpSelection();
          const hasPrice = sel.price > 0;
          addBtn.disabled = !hasPrice;
          buyBtn.disabled = !hasPrice;
          addBtn.title = hasPrice ? "" : "Select Small, Medium, or Large for fixed-price checkout";
          buyBtn.title = addBtn.title;
        }
        if (sizeEl) sizeEl.addEventListener("change", syncDisabled);
        syncDisabled();

        addBtn.addEventListener("click", () => {
          const item = readSpSelectionWithPreview();
          if (!item.price) return;
          addItem(item);
          showToast(item.name);
        });
        buyBtn.addEventListener("click", () => {
          const item = readSpSelectionWithPreview();
          if (!item.price) return;
          addItem(item);
          location.href = "checkout.html";
        });
      }
    }

    // 2. .product-detail pages (7 original fixed-price products)
    const prodDetail = document.querySelector(".product-detail");
    if (prodDetail) {
      const ctaWrap = prodDetail.querySelector(".product-cta");
      const titleEl = prodDetail.querySelector("h1");
      const priceEl = prodDetail.querySelector(".product-price");
      const imgEl = prodDetail.querySelector("img");
      const priceNum = priceEl ? Number(priceEl.textContent.replace(/[^\d]/g, "")) : 0;

      if (ctaWrap && priceNum > 0 && !ctaWrap.querySelector(".js-add-cart")) {
        const sizeButtons = Array.from(prodDetail.querySelectorAll(".pdp-size-option"));
        const sizeTextEl = prodDetail.querySelector("[data-pd-size-text]");
        const waBtn = prodDetail.querySelector(".btn-whatsapp");
        const item = {
          id: (location.pathname.split("/").pop() || "sign").replace(".html", ""),
          name: titleEl ? titleEl.textContent.trim() : "Neonix Sign",
          price: priceNum,
          size: "Standard",
          color: "As shown",
          image: imgEl ? imgEl.getAttribute("src") : "",
          url: location.pathname.split("/").pop() || "shop.html",
        };
        const applyPdSize = (btn) => {
          if (!btn) return;
          sizeButtons.forEach((b) => {
            const on = b === btn;
            b.classList.toggle("is-active", on);
            b.setAttribute("aria-pressed", String(on));
          });
          const p = Number(btn.getAttribute("data-price")) || priceNum;
          const lbl = btn.getAttribute("data-size-label") || "Medium";
          const dims = btn.getAttribute("data-dimensions") || "";
          item.price = p;
          item.size = dims ? `${lbl} (${dims})` : lbl;
          if (priceEl) priceEl.textContent = rupees(p);
          if (sizeTextEl && dims) sizeTextEl.textContent = dims;
          if (waBtn) {
            const msg = `Hi Neonix, I want to order "${item.name}" (${item.size}) listed at ${rupees(p)}. Please share delivery & mockup details.`;
            waBtn.href = `https://wa.me/${encodeURIComponent(C.whatsapp || "919958657208")}?text=${encodeURIComponent(msg)}`;
          }
        };
        if (sizeButtons.length) {
          applyPdSize(sizeButtons.find((b) => b.classList.contains("is-active")) || sizeButtons[0]);
          sizeButtons.forEach((b) => b.addEventListener("click", () => applyPdSize(b)));
        }
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-primary btn-pill js-add-cart";
        addBtn.textContent = "Add to Cart";
        addBtn.addEventListener("click", () => {
          addItem(item);
          showToast(item.name);
        });

        const buyBtn = document.createElement("button");
        buyBtn.type = "button";
        buyBtn.className = "btn btn-cyan btn-pill js-buy-now";
        buyBtn.textContent = "Buy Now";
        buyBtn.addEventListener("click", () => {
          addItem(item);
          location.href = "checkout.html";
        });

        ctaWrap.prepend(buyBtn);
        ctaWrap.prepend(addBtn);
      }
    }
  }

  function initCheckoutPage() {
    const root = document.getElementById("checkout-root");
    if (!root) return;

    const states = [
      "Delhi",
      "Haryana (Gurugram / Faridabad)",
      "Uttar Pradesh (Noida / Ghaziabad)",
    ];

    function render() {
      const items = loadCart();
      const total = subtotal();
      const shipping = Number(C.shippingFee) || 0;
      const grandTotal = total + shipping;
      const gatewayLabel = C.paymentGateway === "razorpay" && C.razorpayKeyId ? "Razorpay" : "Cashfree";

      if (!items.length) {
        root.innerHTML = `
          <div class="checkout-panel" style="text-align:center;padding:2.5rem 1.5rem">
            <h2>Your cart is empty</h2>
            <p class="section-sub" style="margin:0.5rem auto 1.25rem">Browse our ready-to-order LED neon signs or configure a fixed-price custom neon sign.</p>
            <div class="cta-row" style="justify-content:center">
              <a class="btn btn-primary btn-pill" href="shop.html">Browse Shop</a>
              <a class="btn btn-outline btn-pill" href="custom-neon-package.html">Custom Neon Sign</a>
            </div>
          </div>`;
        return;
      }

      const itemsHtml = items
        .map(
          (it, idx) => `
          <div class="checkout-item">
            <img src="${esc(sanitizePreview(it.preview) || it.image)}" alt="${esc(it.name)}" />
            <div>
              <h3><a href="${esc(it.url)}">${esc(it.name)}</a></h3>
              <div class="checkout-item-meta">
                Size: ${esc(it.size)} · Colour: ${esc(it.color)}
                ${it.customText ? `<br/>Custom text: <strong>${esc(it.customText)}</strong>` : ""}
              </div>
              <div class="qty-box">
                <button type="button" data-qty="${idx}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                <span>${Number(it.qty) || 1}</span>
                <button type="button" data-qty="${idx}" data-delta="1" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" data-remove="${idx}" style="background:none;border:0;color:var(--muted);font-size:0.78rem;margin-left:0.65rem;cursor:pointer;text-decoration:underline">Remove</button>
            </div>
            <div style="text-align:right;font-weight:700">${rupees(it.price * (Number(it.qty) || 1))}</div>
          </div>`
        )
        .join("");

      const halfAdv = Math.ceil(grandTotal * 0.5);
      const halfBal = grandTotal - halfAdv;

      root.innerHTML = `
        <div class="checkout-grid">
          <form class="checkout-panel" id="checkout-form">
            <h2 style="margin-top:0">Delivery &amp; Contact Details</h2>
            <div class="grid-2" style="gap:0.9rem">
              <label class="sp-option">Full Name *<input class="input" type="text" id="co-name" required minlength="3" placeholder="e.g. Aarav Sharma" /></label>
              <label class="sp-option">10-Digit Mobile *<input class="input" type="tel" id="co-phone" required pattern="[0-9]{10}" maxlength="10" placeholder="9876543210" /></label>
            </div>
            <label class="sp-option">Email Address *<input class="input" type="email" id="co-email" required placeholder="you@example.com" /></label>
            <label class="sp-option">House / Flat / Street Address *<input class="input" type="text" id="co-address" required placeholder="House/Flat No., Building, Street, Sector" /></label>
            <div class="grid-2" style="gap:0.9rem">
              <label class="sp-option">City *<input class="input" type="text" id="co-city" required placeholder="New Delhi" /></label>
              <label class="sp-option">PIN Code *<input class="input" type="text" id="co-pin" required pattern="[0-9]{6}" maxlength="6" placeholder="110001" /></label>
            </div>
            <label class="sp-option">State *
              <select id="co-state" required>
                ${states.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}
              </select>
            </label>
            <div class="sp-option">
              <span>Location Pin (Optional — helps delivery)</span>
              <div style="display:flex;gap:0.5rem;align-items:center;margin-top:0.35rem;flex-wrap:wrap">
                <input class="input" type="text" id="co-location" placeholder="Paste Google Maps link or tag your location" style="flex:1;min-width:200px" />
                <button type="button" class="btn btn-outline" id="co-loc-btn" style="white-space:nowrap;padding:0.62rem 0.9rem;font-size:0.86rem">📍 Tag My Location</button>
              </div>
              <small id="co-loc-status" class="checkout-item-meta" style="display:block;margin-top:0.25rem"></small>
            </div>

            <h2 style="margin-top:1.5rem">Payment Option</h2>
            <div class="pay-options">
              <label class="pay-card">
                <input type="radio" name="pay_mode" value="full" checked />
                <div>
                  <strong>Pay 100% Online (UPI / Cards / Netbanking)</strong>
                  <div class="checkout-item-meta">Pay ${rupees(grandTotal)} now via ${gatewayLabel} (UPI, GPay, PhonePe, Paytm, Cards, Netbanking).</div>
                </div>
              </label>
              <label class="pay-card">
                <input type="radio" name="pay_mode" value="advance50" />
                <div>
                  <strong>50% Advance Online + 50% Balance on Delivery</strong>
                  <div class="checkout-item-meta">Pay ${rupees(halfAdv)} online now to start fabrication; pay remaining ${rupees(halfBal)} at delivery.</div>
                </div>
              </label>
            </div>

            <button type="submit" class="btn btn-primary btn-pill" style="width:100%;padding:0.95rem 1.4rem;font-size:1rem" id="co-submit">
              Pay ${rupees(grandTotal)} &amp; Place Order
            </button>
            <p class="section-sub" style="font-size:0.8rem;margin-top:0.75rem">
              By placing an order, you agree to our <a href="shipping.html">Shipping Policy</a>, <a href="returns.html">Returns &amp; Warranty Policy</a>, and <a href="terms.html">Terms</a>.
            </p>
            <div class="pay-badges">
              <span>UPI / QR</span><span>Google Pay</span><span>PhonePe</span><span>Paytm</span><span>Visa / Mastercard</span><span>RuPay</span><span>Netbanking</span>
            </div>
          </form>

          <aside class="checkout-panel">
            <h2 style="margin-top:0">Order Summary (${count()} item${count() === 1 ? "" : "s"})</h2>
            <div class="checkout-items">${itemsHtml}</div>
            <div style="margin-top:1rem;padding-top:0.75rem;border-top:1px solid var(--border)">
              <div class="summary-row"><span>Subtotal</span><span>${rupees(total)}</span></div>
              <div class="summary-row"><span>Delhi NCR Delivery</span><span style="color:var(--green)">FREE</span></div>
              <div class="summary-row total"><span>Order Total</span><span>${rupees(grandTotal)}</span></div>
              <div class="summary-row" id="co-due-row" style="color:var(--cyan);font-weight:700"><span>Payable Now</span><span id="co-due-amt">${rupees(grandTotal)}</span></div>
            </div>
          </aside>
        </div>`;

      root.querySelectorAll("[data-qty]").forEach((btn) => {
        btn.addEventListener("click", () => {
          setQty(Number(btn.dataset.qty), Number(btn.dataset.delta));
          render();
        });
      });
      root.querySelectorAll("[data-remove]").forEach((btn) => {
        btn.addEventListener("click", () => {
          removeItem(Number(btn.dataset.remove));
          render();
        });
      });

      const radios = root.querySelectorAll('input[name="pay_mode"]');
      const submitBtn = document.getElementById("co-submit");
      const dueAmt = document.getElementById("co-due-amt");
      radios.forEach((r) =>
        r.addEventListener("change", () => {
          const is50 = r.value === "advance50" && r.checked;
          const payable = is50 ? halfAdv : grandTotal;
          dueAmt.textContent = is50 ? `${rupees(payable)} (50% advance; ${rupees(halfBal)} at delivery)` : rupees(payable);
          submitBtn.textContent = `Pay ${rupees(payable)} & Place Order`;
        })
      );

      const locBtn = document.getElementById("co-loc-btn");
      const locInput = document.getElementById("co-location");
      const locStatus = document.getElementById("co-loc-status");
      if (locBtn && locInput) {
        locBtn.addEventListener("click", () => {
          if (!navigator.geolocation) {
            if (locStatus) locStatus.textContent = "Location is not supported by this browser. You can paste a Google Maps link instead.";
            return;
          }
          locBtn.disabled = true;
          locBtn.textContent = "Getting location...";
          if (locStatus) locStatus.textContent = "";
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const lat = pos.coords.latitude.toFixed(6);
              const lng = pos.coords.longitude.toFixed(6);
              locInput.value = `https://maps.google.com/?q=${lat},${lng}`;
              locBtn.disabled = false;
              locBtn.textContent = "📍 Location Tagged";
              if (locStatus) locStatus.textContent = `Pinned (${lat}, ${lng}) — ready to send with your order.`;
            },
            (err) => {
              locBtn.disabled = false;
              locBtn.textContent = "📍 Tag My Location";
              if (locStatus) locStatus.textContent = err && err.code === 1
                ? "Location permission denied. You can still paste a Google Maps link."
                : "Could not detect location. You can paste a Google Maps link.";
            },
            { enableHighAccuracy: true, timeout: 10000 }
          );
        });
      }

      const form = document.getElementById("checkout-form");
      form.addEventListener("submit", (e) => {
        e.preventDefault();

        const mode = root.querySelector('input[name="pay_mode"]:checked')?.value || "full";
        const payable = mode === "advance50" ? halfAdv : grandTotal;
        const orderRef = newOrderRef();
        const customer = {
          name: document.getElementById("co-name").value.trim(),
          phone: document.getElementById("co-phone").value.trim(),
          email: document.getElementById("co-email").value.trim(),
          address: document.getElementById("co-address").value.trim(),
          city: document.getElementById("co-city").value.trim(),
          pin: document.getElementById("co-pin").value.trim(),
          state: document.getElementById("co-state").value,
          location: (document.getElementById("co-location")?.value || "").trim(),
        };
        const order = {
          orderRef,
          customer,
          items: items.map((item) => {
            const copy = { ...item };
            delete copy.preview;
            delete copy.factoryPdf;
            return copy;
          }),
          mode,
          payable,
          grandTotal,
          halfAdv,
          halfBal,
          createdAt: new Date().toISOString(),
        };

        savePendingOrder(order);

        function resetSubmit() {
          submitBtn.disabled = false;
          submitBtn.textContent = `Pay ${rupees(payable)} & Place Order`;
        }

        function launchRazorpay(currentOrder) {
          function openRzp() {
            try {
              const rzp = new window.Razorpay({
                key: C.razorpayKeyId,
                amount: Math.round(currentOrder.payable * 100),
                currency: "INR",
                name: C.brand || "Neonix",
                description: `Order ${currentOrder.orderRef} (${mode === "advance50" ? "50% Advance" : "Full Payment"})`,
                prefill: {
                  name: currentOrder.customer.name,
                  email: currentOrder.customer.email,
                  contact: "+91" + currentOrder.customer.phone,
                },
                notes: { order_ref: currentOrder.orderRef, city: currentOrder.customer.city, pin: currentOrder.customer.pin },
                theme: { color: "#ff2ec4" },
                handler: function (resp) {
                  renderOrderConfirmation(currentOrder, resp.razorpay_payment_id || "");
                },
              });
              rzp.open();
            } catch (error) {
              resetSubmit();
              alert((error && error.message) || "Could not open Razorpay checkout. Please try again.");
            }
          }
          if (window.Razorpay) {
            openRzp();
          } else {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = openRzp;
            script.onerror = () => {
              resetSubmit();
              alert("Razorpay checkout could not be loaded. Please check your connection and try again.");
            };
            document.head.appendChild(script);
          }
        }

        if (C.paymentGateway === "razorpay" && C.razorpayKeyId) {
          launchRazorpay(order);
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Connecting to Cashfree...";

        function launchCashfree(paymentSessionId, cashfreeMode) {
          function openCheckout() {
            const factory = window.Cashfree;
            if (!factory) {
              resetSubmit();
              alert("Cashfree checkout could not be loaded. Please check your connection and try again.");
              return;
            }

            try {
              const cashfree = typeof factory === "function" ? factory({ mode: cashfreeMode === "production" ? "production" : "sandbox" }) : factory;
              if (!cashfree || typeof cashfree.checkout !== "function") {
                throw new Error("Cashfree checkout is not available.");
              }
              const result = cashfree.checkout({
                paymentSessionId,
                redirectTarget: "_self",
              });
              if (result && typeof result.catch === "function") {
                result.catch((error) => {
                  resetSubmit();
                  alert((error && error.message) || "Could not open Cashfree checkout. Please try again.");
                });
              }
            } catch (error) {
              resetSubmit();
              alert((error && error.message) || "Could not open Cashfree checkout. Please try again.");
            }
          }

          if (window.Cashfree) {
            openCheckout();
            return;
          }

          const existing = document.querySelector('script[data-cashfree-sdk="1"]');
          if (existing) {
            existing.addEventListener("load", openCheckout, { once: true });
            existing.addEventListener(
              "error",
              () => {
                resetSubmit();
                alert("Cashfree checkout could not be loaded. Please check your connection and try again.");
              },
              { once: true }
            );
            return;
          }

          const script = document.createElement("script");
          script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
          script.async = true;
          script.dataset.cashfreeSdk = "1";
          script.onload = openCheckout;
          script.onerror = () => {
            resetSubmit();
            alert("Cashfree checkout could not be loaded. Please check your connection and try again.");
          };
          document.head.appendChild(script);
        }

        fetch("/api/create-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ orderRef, amount: payable, customer, items, payMode: mode }),
        })
          .then((response) => response.json().then((data) => ({ ok: response.ok, status: response.status, data })))
          .then(({ ok, data }) => {
            if (ok && data && data.paymentSessionId) {
              order.orderRef = data.orderRef || orderRef;
              savePendingOrder(order);
              launchCashfree(data.paymentSessionId, data.mode);
              return;
            }

            if (data && data.unconfigured) {
              renderPaymentUnavailable(order, data.error || "Cashfree is not configured.");
              return;
            }

            resetSubmit();
            alert((data && data.error) || "Could not start the payment. Please try again.");
          })
          .catch(() => {
            resetSubmit();
            alert("Could not reach the payment server. Please check your connection and try again, or order on WhatsApp.");
          });
      });

    }

      function renderOrderConfirmation(order, paymentId) {
        const customer = order?.customer || {};
        const mode = order?.mode || "full";
        const total = Number(order?.grandTotal ?? order?.payable ?? 0);
        const payable = Number(order?.payable ?? total);
        const halfBal = Number(order?.halfBal ?? Math.max(0, total - Math.ceil(total * 0.5)));
        const shipLine = shipToLine(customer);
        const locationUrl = /^https?:\/\//i.test(customer.location || "") ? customer.location : "";

        clear();
        clearPendingOrder();

        const convId = C.analytics && C.analytics.purchaseConversion;
        if (convId && typeof window.gtag === "function") {
          window.gtag("event", "conversion", {
            send_to: convId,
            value: total || 1.0,
            currency: "INR",
            transaction_id: String(order?.orderRef || paymentId || "")
          });
        }

        root.innerHTML = `
          <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
            <p class="sp-eyebrow" style="color:var(--green)">Payment Successful</p>
            <h2>Thank you${customer.name ? `, ${esc(customer.name)}` : ""}!</h2>
            <p>Order Reference: <strong>${esc(order?.orderRef || "NX-PAID")}</strong>${paymentId ? ` · Payment ID: <strong>${esc(paymentId)}</strong>` : ""}</p>
            <p class="section-sub" style="margin:0.75rem auto">
              Order Total: <strong>${rupees(total)}</strong> · ${
                mode === "advance50"
                  ? `50% Advance Paid: <strong>${rupees(payable)}</strong> · Balance on Delivery: <strong>${rupees(halfBal)}</strong>`
                  : `Paid Online: <strong>${rupees(payable)}</strong>`
              }
            </p>
            ${shipLine ? `<p class="section-sub" style="margin:0.75rem auto">Delivery to: ${esc(shipLine)}${locationUrl ? ` · <a href="${esc(locationUrl)}" target="_blank" rel="noopener">Location Pin</a>` : ""}</p>` : ""}
            <p class="section-sub" style="margin:0.75rem auto">Our team will share your digital mockup on WhatsApp before fabrication begins.</p>
            <div class="cta-row" style="justify-content:center;margin-top:1.25rem">
              <a class="btn btn-whatsapp btn-pill" href="${esc(waLink(orderWhatsAppMessage(order, paymentId, "PAID")))}" target="_blank" rel="noopener">Confirm Mockup on WhatsApp</a>
              <a class="btn btn-outline btn-pill" href="shop.html">Continue Shopping</a>
            </div>
          </div>`;
      }

      function renderPaymentPending(order, data) {
        const status = String(data?.orderStatus || "").toUpperCase();
        const expired = status === "EXPIRED" || status === "TERMINATED" || status === "TERMINATION_REQUESTED";
        const verifyFailed = Boolean(data && data.ok === false && !data.unconfigured);
        const title = data?.unconfigured
          ? "Online Payment Unavailable"
          : expired
            ? "Payment Session Expired"
            : verifyFailed
              ? "We Could Not Verify the Payment"
              : "Payment Pending";
        const message = data?.unconfigured
          ? "Online payment is not available right now. Your cart is saved. Please send us the order on WhatsApp and we will arrange payment."
          : expired
            ? "This payment session is no longer active. Your cart is still saved, so you can start a new payment."
            : verifyFailed
              ? "We could not reach Cashfree to confirm the payment. If money was deducted, please send us the order reference on WhatsApp and we will check it."
              : "We have not received a successful payment for this order yet. If money was deducted, it may take a moment to confirm.";

        root.innerHTML = `
          <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
            <p class="sp-eyebrow" style="color:var(--amber, #f5a623)">${esc(title)}</p>
            <h2>${order?.orderRef ? `Order ${esc(order.orderRef)}` : "Order status"}</h2>
            <p class="section-sub" style="margin:0.75rem auto">${esc(message)}</p>
            ${data?.paymentId ? `<p>Payment ID: <strong>${esc(data.paymentId)}</strong> · Status: <strong>${esc(data.paymentStatus || status || "PENDING")}</strong></p>` : ""}
            <p class="section-sub" style="margin:0.75rem auto">Amount: <strong>${rupees(order?.payable ?? order?.grandTotal ?? data?.orderAmount ?? 0)}</strong></p>
            <div class="cta-row" style="justify-content:center;margin-top:1.25rem">
              ${order?.orderRef && !expired && !data?.unconfigured ? `<button type="button" class="btn btn-primary btn-pill" id="co-recheck">Check Payment Status</button>` : ""}
              <a class="btn btn-whatsapp btn-pill" href="${esc(waLink(orderWhatsAppMessage(order, data?.paymentId || "", status || (order?.orderRef ? "PENDING" : "ORDER NOT FOUND"))))}" target="_blank" rel="noopener">Send Order on WhatsApp</a>
              <a class="btn btn-outline btn-pill" href="checkout.html">Back to Checkout</a>
            </div>
          </div>`;

        const recheck = document.getElementById("co-recheck");
        if (recheck) {
          recheck.addEventListener("click", async () => {
            recheck.disabled = true;
            recheck.textContent = "Checking...";
            const result = await verifyPayment(order?.orderRef);
            if (result && result.paid) {
              renderOrderConfirmation(order, result.paymentId || "");
            } else {
              renderPaymentPending(order, result || { ok: false, error: "Verification failed." });
            }
          });
        }
      }

      function renderPaymentUnavailable(order, reason) {
        console.error("Cashfree checkout unavailable:", reason);
        root.innerHTML = `
          <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
            <p class="sp-eyebrow" style="color:var(--amber, #f5a623)">Online Payment Unavailable</p>
            <h2>${order?.orderRef ? `Order ${esc(order.orderRef)}` : "Order"}</h2>
            <p class="section-sub" style="margin:0.75rem auto">Online payment could not be started right now. Your cart is saved. You can send the order to us on WhatsApp and we will arrange payment and your mockup.</p>
            <p class="section-sub" style="margin:0.75rem auto">Payable now: <strong>${rupees(order?.payable ?? order?.grandTotal ?? 0)}</strong></p>
            <div class="cta-row" style="justify-content:center;margin-top:1.25rem">
              <a class="btn btn-whatsapp btn-pill" href="${esc(waLink(orderWhatsAppMessage(order, "", "PAYMENT NOT STARTED")))}" target="_blank" rel="noopener">Order on WhatsApp</a>
              <a class="btn btn-outline btn-pill" href="checkout.html">Back to Checkout</a>
            </div>
          </div>`;
      }

      function showVerifyingPayment(orderRef) {
        root.innerHTML = `
          <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
            <p class="sp-eyebrow" style="color:var(--cyan)">Verifying Payment</p>
            <h2>Please wait...</h2>
            <p class="section-sub" style="margin:0.75rem auto">We are confirming Order <strong>${esc(orderRef)}</strong> with Cashfree. Please do not close this page.</p>
          </div>`;
      }

      async function verifyPayment(orderId) {
        if (!orderId) return { ok: false, error: "Missing order reference." };

        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const response = await fetch(`/api/verify-payment?order_id=${encodeURIComponent(orderId)}`, {
              headers: { Accept: "application/json" },
              cache: "no-store",
            });
            const data = await response.json();
            if (
              data &&
              (data.paid ||
                ["EXPIRED", "TERMINATED", "TERMINATION_REQUESTED"].includes(data.orderStatus) ||
                attempt === 2)
            ) {
              return data;
            }
          } catch {
            if (attempt === 2) return { ok: false, error: "Could not verify the payment." };
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }

        return { ok: false, error: "Could not verify the payment." };
      }

      function orderFromVerification(orderRef, data) {
        const amount = Number(data?.orderAmount ?? data?.paymentAmount ?? 0);
        return {
          orderRef,
          customer: {},
          items: [],
          mode: "full",
          grandTotal: amount,
          payable: Number(data?.paymentAmount ?? amount),
          halfAdv: amount,
          halfBal: 0,
        };
      }

      const params = new URLSearchParams(location.search);
      if (params.get("status") === "cashfree_return") {
        const returnOrderId = params.get("order_id") || params.get("ref") || "";
        if (!returnOrderId) {
          renderPaymentPending(
            { orderRef: "", customer: {}, items: [], mode: "full", grandTotal: 0, payable: 0 },
            { ok: false, orderStatus: "", error: "Missing order reference." }
          );
          return;
        }

        const pending = loadPendingOrder();
        const knownOrder = pending && pending.orderRef === returnOrderId ? pending : null;

        showVerifyingPayment(returnOrderId);
        verifyPayment(returnOrderId)
          .then((result) => {
            const finalOrder = knownOrder || orderFromVerification(returnOrderId, result);
            if (result && result.paid) {
              renderOrderConfirmation(finalOrder, result.paymentId || "");
            } else {
              renderPaymentPending(finalOrder, result || { ok: false, error: "Verification failed." });
            }
          })
          .catch(() => {
            renderPaymentPending(
              knownOrder || orderFromVerification(returnOrderId, null),
              { ok: false, error: "Verification failed." }
            );
          });
        return;
      }

      render();
    }

  window.NEONIX_CART = {
    loadCart,
    addItem,
    setQty,
    removeItem,
    clear,
    count,
    subtotal,
    updateBadge,
    canvasPreviewDataUrl: previewFromCanvas,
    customTextPreviewDataUrl,
  };

  try {
    if (document.fonts && typeof document.fonts.load === "function") {
      document.fonts.load('700 120px "RomanceDelighterBold"').catch(() => {});
    }
  } catch {
    /* font preload is optional */
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      updateBadge();
      wireProductPages();
      initCheckoutPage();
    });
  } else {
    updateBadge();
    wireProductPages();
    initCheckoutPage();
  }
})();
