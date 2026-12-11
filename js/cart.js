/**
 * Neonix — Shopping Cart & Online Checkout (static-site compatible + Razorpay ready)
 */
(function () {
  "use strict";

  const STORAGE_KEY = "neonix_cart_v1";
  const C = window.NEON_CONFIG || {};

  function rupees(n) {
    return "\u20B9" + Math.round(Number(n) || 0).toLocaleString("en-IN");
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
      /* ignore quota errors */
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
    const key = [item.id, item.size || "", item.color || "", item.customText || ""].join("|");
    const existing = items.find(
      (it) => [it.id, it.size || "", it.color || "", it.customText || ""].join("|") === key
    );
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + (Number(item.qty) || 1);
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
          const item = readSpSelection();
          if (!item.price) return;
          addItem(item);
          showToast(item.name);
        });
        buyBtn.addEventListener("click", () => {
          const item = readSpSelection();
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
        const item = {
          id: (location.pathname.split("/").pop() || "sign").replace(".html", ""),
          name: titleEl ? titleEl.textContent.trim() : "Neonix Sign",
          price: priceNum,
          size: "Standard",
          color: "As shown",
          image: imgEl ? imgEl.getAttribute("src") : "",
          url: location.pathname.split("/").pop() || "shop.html",
        };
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
      "Delhi", "Haryana", "Uttar Pradesh", "Maharashtra", "Karnataka", "Tamil Nadu",
      "Telangana", "Gujarat", "Rajasthan", "West Bengal", "Punjab", "Chandigarh",
      "Madhya Pradesh", "Kerala", "Bihar", "Odisha", "Assam", "Andhra Pradesh",
      "Jharkhand", "Chhattisgarh", "Uttarakhand", "Himachal Pradesh", "Goa",
      "Jammu and Kashmir", "Puducherry", "Other State / UT",
    ];

    function render() {
      const items = loadCart();
      const total = subtotal();
      const shipping = Number(C.shippingFee) || 0;
      const grandTotal = total + shipping;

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
            <img src="${esc(it.image)}" alt="${esc(it.name)}" />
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
              <label class="sp-option">Full Name *<input class="input" type="text" id="co-name" required placeholder="e.g. Aarav Sharma" /></label>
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
                  <div class="checkout-item-meta">Pay ${rupees(grandTotal)} now via Slice (UPI, GPay, PhonePe, Paytm, Cards, Netbanking).</div>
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
              <div class="summary-row"><span>Pan-India Shipping</span><span style="color:var(--green)">FREE</span></div>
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
        const orderRef = "NX-" + Date.now().toString().slice(-6);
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

        function showConfirmation(paymentId) {
          const baseOrigin = /^https?:/.test(location.origin) ? location.origin : "https://neon.signageworks.in";
          const summaryLines = items
            .map((it) => {
              const previewUrl = it.image ? new URL(it.image.split("?")[0], baseOrigin + "/").href : "";
              return `• ${it.name} (${it.size}, ${it.color}${it.customText ? `, Text: ${it.customText}` : ""}) × ${it.qty} = ${rupees(it.price * it.qty)}${previewUrl ? `\n  Preview: ${previewUrl}` : ""}`;
            })
            .join("\n");
          clear();
          root.innerHTML = `
            <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
              <p class="sp-eyebrow" style="color:var(--green)">Order Received</p>
              <h2>Thank you, ${esc(customer.name)}!</h2>
              <p>Order Reference: <strong>${esc(orderRef)}</strong>${paymentId ? ` · Payment ID: <strong>${esc(paymentId)}</strong>` : ""}</p>
              <p class="section-sub" style="margin:0.75rem auto">
                Order Total: <strong>${rupees(grandTotal)}</strong> · ${
                  mode === "advance50"
                    ? `50% Advance: <strong>${rupees(halfAdv)}</strong> · Balance on Delivery: <strong>${rupees(halfBal)}</strong>`
                    : `Paid Online: <strong>${rupees(grandTotal)}</strong>`
                }
              </p>
              <p class="section-sub" style="margin:0.75rem auto">Delivery to: ${esc(customer.address)}, ${esc(customer.city)}, ${esc(customer.state)} - ${esc(customer.pin)}${customer.location ? ` · <a href="${esc(customer.location)}" target="_blank" rel="noopener">Location Pin</a>` : ""}</p>
              <div class="cta-row" style="justify-content:center;margin-top:1.25rem">
                <a class="btn btn-whatsapp btn-pill" href="https://wa.me/${encodeURIComponent(C.whatsapp || "919958657208")}?text=${encodeURIComponent(
                  `Order ${orderRef}${paymentId ? ` (Paid ${paymentId})` : ""}\n${summaryLines}\nTotal: ${rupees(grandTotal)} (${mode === "advance50" ? "50% Advance" : "100% Online"})\nShip to: ${customer.name}, ${customer.phone}, ${customer.address}, ${customer.city}, ${customer.state} - ${customer.pin}${customer.location ? `\nLocation: ${customer.location}` : ""}`
                )}" target="_blank" rel="noopener">Confirm Mockup on WhatsApp</a>
                <a class="btn btn-outline btn-pill" href="shop.html">Continue Shopping</a>
              </div>
            </div>`;
        }

        if (C.paymentGateway === "slice" || !C.razorpayKeyId) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Connecting to Slice Payment Gateway...";
          fetch("/api/create-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderRef, amount: payable, customer, items, payMode: mode }),
          })
            .then((r) => r.json().then((d) => ({ ok: r.ok, status: r.status, d })))
            .then(({ ok, d }) => {
              if (ok && d && d.checkoutUrl) {
                location.href = d.checkoutUrl;
                return;
              }
              if (d && d.unconfigured && !C.razorpayKeyId) {
                showConfirmation("");
                return;
              }
              if (C.razorpayKeyId) {
                launchRazorpay();
              } else {
                submitBtn.disabled = false;
                submitBtn.textContent = `Pay ${rupees(payable)} & Place Order`;
                alert((d && d.error) || "Payment gateway is not configured yet.");
              }
            })
            .catch(() => {
              if (C.razorpayKeyId) {
                launchRazorpay();
              } else {
                showConfirmation("");
              }
            });
          return;
        }

        function launchRazorpay() {
          function openRzp() {
            const rzp = new window.Razorpay({
              key: C.razorpayKeyId,
              amount: payable * 100,
              currency: "INR",
              name: C.brand || "Neonix",
              description: `Order ${orderRef} (${mode === "advance50" ? "50% Advance" : "Full Payment"})`,
              prefill: { name: customer.name, email: customer.email, contact: "+91" + customer.phone },
              notes: { order_ref: orderRef, city: customer.city, pin: customer.pin },
              theme: { color: "#ff2ec4" },
              handler: function (resp) {
                showConfirmation(resp.razorpay_payment_id || orderRef);
              },
            });
            rzp.open();
          }
          if (window.Razorpay) {
            openRzp();
          } else {
            const s = document.createElement("script");
            s.src = "https://checkout.razorpay.com/v1/checkout.js";
            s.onload = openRzp;
            document.head.appendChild(s);
          }
        }
        launchRazorpay();
      });
    }

    const params = new URLSearchParams(location.search);
    if (params.get("status") === "paid") {
      const ref = params.get("ref") || "NX-PAID";
      clear();
      root.innerHTML = `
        <div class="checkout-panel" style="max-width:680px;margin:1rem auto;text-align:center;padding:2rem">
          <p class="sp-eyebrow" style="color:var(--green)">Payment Successful</p>
          <h2>Thank you for your order!</h2>
          <p>Order Reference: <strong>${esc(ref)}</strong></p>
          <p class="section-sub" style="margin:0.75rem auto">Our team will share your digital mockup on WhatsApp before fabrication begins.</p>
          <div class="cta-row" style="justify-content:center;margin-top:1.25rem">
            <a class="btn btn-whatsapp btn-pill" href="https://wa.me/${encodeURIComponent(C.whatsapp || "919958657208")}?text=${encodeURIComponent("Hi Neonix, I just completed payment for Order " + ref + ". Please share my digital mockup.")}" target="_blank" rel="noopener">Message on WhatsApp</a>
            <a class="btn btn-outline btn-pill" href="shop.html">Continue Shopping</a>
          </div>
        </div>`;
      return;
    }

    render();
  }

  window.NEONIX_CART = { loadCart, addItem, setQty, removeItem, clear, count, subtotal, updateBadge };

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
