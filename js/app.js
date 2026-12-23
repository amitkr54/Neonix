/**
 * Neonix — Mobile-First Header, Story Category Strip, Catalog & Inquiry Logic
 */
(function () {
  const C = window.NEON_CONFIG;
  if (!C) return;

  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const rupees = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

  const waUrl = (message) =>
    `https://wa.me/${encodeURIComponent(C.whatsapp)}?text=${encodeURIComponent(message)}`;

  const currentFile = () => location.pathname.split("/").pop() || "index.html";

  function isOfferActive() {
    if (!C.offer || !C.offer.enabled) return false;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return (!C.offer.startDate || today >= C.offer.startDate) && (!C.offer.endDate || today <= C.offer.endDate);
  }

  function renderHeaderFooter() {
    const page = currentFile();
    const navItems = [
      ["index.html", "Home"],
      ["custom-neon-sign.html", "Custom Neon"],
      ["shop.html", "Shop All"],
      ["our-work.html", "Our Work"],
      ["about.html", "About"],
      ["faq.html", "FAQ"],
      ["contact.html", "Contact"],
    ];

    // business-type pages: second menu row on desktop, listed in the drawer on mobile
    const catItems = [
      ["restaurant-neon-signs.html", "Restaurant & Cafe"],
      ["salon-neon-signs.html", "Salon & Beauty"],
      ["gym-neon-signs.html", "Gym & Fitness"],
      ["wedding-neon-signs-delhi.html", "Wedding"],
      ["birthday-neon-signs.html", "Birthday"],
      ["bedroom-neon-signs.html", "Bedroom"],
      ["name-neon-signs.html", "Name Signs"],
      ["spiritual-neon-signs.html", "Spiritual"],
    ];
    const catHtml = catItems
      .map(([href, label]) => `<a href="${href}"${page === href ? ' aria-current="page"' : ""}>${esc(label)}</a>`)
      .join("");

    const promoHtml = isOfferActive()
      ? `<div class="promo-bar">${esc(C.offer.text)}${
          C.offer.code ? `<span class="promo-code">${esc(C.offer.code)}</span>` : ""
        }</div>`
      : "";

    const navHtml = navItems
      .map(
        ([href, label]) =>
          `<a href="${href}"${page === href ? ' aria-current="page"' : ""}>${esc(label)}</a>`
      )
      .join("");

    const headerMount = document.getElementById("site-header");
    if (headerMount) {
      // Static HTML is prerendered in pages for SEO/no-JS. Only render if missing.
      if (!headerMount.querySelector(".site-header")) {
        headerMount.innerHTML = `
        <div class="top-strip">${esc(C.shipping.toUpperCase())}</div>
        ${promoHtml}
        <header class="site-header">
          <div class="container nav-row">
            <button type="button" class="icon-trigger menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="17" y2="18"/></svg>
            </button>

            <a class="brand-link" href="index.html" aria-label="${esc(C.brand)} home">
              <img class="brand-logo-img" src="images/neonix-logo.svg" alt="${esc(C.brand)}" width="160" height="50" />
            </a>

            <nav class="nav-links" aria-label="Main navigation">${navHtml}</nav>

            <div class="nav-actions">
              <button type="button" class="icon-trigger" id="header-search-toggle" aria-label="Search signs" aria-expanded="false" aria-controls="header-search-bar">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>
              </button>
              <a class="icon-trigger cart-trigger" href="checkout.html" aria-label="Shopping cart and checkout">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
                <span class="cart-badge" id="cart-count" hidden>0</span>
              </a>
              <a class="btn btn-primary btn-sm desktop-cta" href="custom-neon-sign.html">Design Your Sign</a>
            </div>
          </div>

          <nav class="nav-cats" aria-label="Neon signs by type">
            <div class="container">${catHtml}</div>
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
            ${navHtml}
            <p class="drawer-title">Neon signs by type</p>
            ${catHtml}
          </nav>
        </header>`;
      }

      const menuBtn = document.getElementById("menu-toggle");
      const drawer = document.getElementById("mobile-drawer");
      const searchBtn = document.getElementById("header-search-toggle");
      const searchBar = document.getElementById("header-search-bar");
      const searchInput = document.getElementById("header-search-input");

      menuBtn?.addEventListener("click", () => {
        const open = drawer.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(open));
      });

      searchBtn?.addEventListener("click", () => {
        const open = searchBar.classList.toggle("open");
        searchBtn.setAttribute("aria-expanded", String(open));
        if (open) searchInput?.focus();
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          drawer?.classList.remove("open");
          menuBtn?.setAttribute("aria-expanded", "false");
          searchBar?.classList.remove("open");
          searchBtn?.setAttribute("aria-expanded", "false");
        }
      });
    }

    const footerMount = document.getElementById("site-footer");
    if (footerMount && !footerMount.querySelector(".site-footer")) {
      const year = new Date().getFullYear();
      footerMount.innerHTML = `
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <a href="index.html" aria-label="${esc(C.brand)} home" style="display:inline-block">
                  <img class="brand-logo-img" src="images/neonix-logo.svg" alt="${esc(C.brand)}" width="150" height="47" />
                </a>
                <p class="section-sub" style="margin-top:0.65rem">${esc(C.tagline)}</p>
                <p class="section-sub" style="margin-top:0.45rem;font-size:0.84rem">${esc(C.shipping)}.</p>
              </div>
              <div>
                <h4>Explore</h4>
                <ul class="footer-links">
                  <li><a href="custom-neon-sign.html">Custom Neon Designer</a></li>
                  <li><a href="shop.html">Ready-to-Order Signs</a></li>
                  <li><a href="restaurant-neon-signs.html">Restaurant, Cafe &amp; Bar Signs</a></li>
                  <li><a href="name-neon-signs.html">Name Neon Signs</a></li>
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
                  <li><a href="tel:${esc(C.phoneHref)}">${esc(C.phoneDisplay)}</a></li>
                  <li><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></li>
                  <li><span>${esc(C.address)}</span></li>
                  <li><span>${esc(C.hours)}</span></li>
                  ${C.googleProfileUrl ? `<li><a href="${esc(C.googleProfileUrl)}" target="_blank" rel="noopener">Find us on Google</a></li>` : ""}
                </ul>
              </div>
            </div>
            <div class="footer-bottom">
              <span>© ${year} ${esc(C.brand)} · ${esc(C.domain.replace(/^https?:\/\//, ""))}</span>
              <span>${esc(C.gstNote)}</span>
            </div>
          </div>
        </footer>
        <a class="wa-float" href="${waUrl(`Hi ${C.brand}, I want to enquire about a custom LED neon sign.`)}" target="_blank" rel="noopener" aria-label="Order on WhatsApp">
          <span>Order On</span>
          <span class="wa-float-icon" aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 0 5.4 0 12c0 2.1.6 4.2 1.6 6L0 24l6.2-1.6A12 12 0 0 0 12 24c6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.5zM12 21.8c-1.8 0-3.6-.5-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9A9.7 9.7 0 0 1 21.8 12c0 5.4-4.4 9.8-9.8 9.8zm5.4-7.3c-.3-.1-1.7-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.4-.5.3-.5v-.5c-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.4.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.3z"/></svg>
          </span>
        </a>`;
    }
  }

  function hydrateConfigFields() {
    document.querySelectorAll("[data-cfg]").forEach((el) => {
      const key = el.getAttribute("data-cfg");
      if (key && key in C) el.textContent = C[key];
    });
    document.querySelectorAll("[data-cfg-href]").forEach((el) => {
      const kind = el.getAttribute("data-cfg-href");
      if (kind === "email") el.setAttribute("href", `mailto:${C.email}`);
      if (kind === "phone") el.setAttribute("href", `tel:${C.phoneHref}`);
      if (kind === "whatsapp") {
        el.setAttribute("href", waUrl(`Hi ${C.brand}, I would like to enquire about a custom LED neon sign.`));
      }
    });
  }

  function designLinkForProduct(p) {
    const preset = p.preset || {};
    const q = new URLSearchParams();
    if (preset.text) q.set("text", preset.text);
    if (preset.font) q.set("font", preset.font);
    if (preset.color) q.set("color", preset.color);
    if (preset.icon) q.set("icon", preset.icon);
    if (preset.size) q.set("size", preset.size);
    return `custom-neon-sign.html?${q.toString()}`;
  }

  function customizerTeaserCardHtml() {
    return `
      <article class="product-card">
        <a class="product-media" href="custom-neon-sign.html">
          <div class="customizer-teaser-stage">
            <span class="teaser-glow">Customise Your Own</span>
            <span class="teaser-input-box">Type here...</span>
          </div>
          <span class="product-badge">CUSTOMIZER</span>
        </a>
        <div class="product-body">
          <h3><a href="custom-neon-sign.html">Custom Text Neon Sign</a></h3>
          <div class="product-meta">26 fonts · 10 colors</div>
          <p class="product-desc">Type up to 3 lines, pick acrylic backing, and preview live on wall backdrops.</p>
          <div class="product-price">From ${rupees(C.pricing.sizes[0].basePrice)}</div>
          <div class="product-actions">
            <a class="btn btn-primary btn-xs" href="custom-neon-sign.html">Design Now</a>
            <a class="btn btn-outline btn-xs" href="contact.html">Logo Quote</a>
          </div>
        </div>
      </article>`;
  }

  function productCardHtml(p) {
    const priceLabel = p.price ? rupees(p.price) : "Made to order";
    const msg = p.price
      ? `Hi ${C.brand}, I want to order "${p.name}" (${p.size}, ${p.color}) listed at ${rupees(p.price)}. Please share delivery & mockup details.`
      : `Hi ${C.brand}, I am interested in "${p.name}" (${p.size}, ${p.color}). Please share price, delivery & mockup details.`;
    return `
      <article class="product-card">
        <div class="product-media">
          <a href="${esc(p.page)}"><img src="${esc(p.image)}" alt="${esc(p.alt || p.name)}" loading="lazy" width="350" height="350" /></a>
          <span class="product-tag">${esc(p.category)}</span>
        </div>
        <div class="product-body">
          <h3><a href="${esc(p.page)}">${esc(p.name)}</a></h3>
          <div class="product-meta">${esc(p.size)} · ${esc(p.color)}</div>
          <p class="product-desc">${esc(p.description)}</p>
          <div class="product-price">${priceLabel}</div>
          <div class="product-actions">
            <a class="btn btn-whatsapp btn-xs" href="${waUrl(msg)}" target="_blank" rel="noopener">${p.price ? "Order WhatsApp" : "Request Quote"}</a>
            <a class="btn btn-outline btn-xs" href="${designLinkForProduct(p)}">Customize</a>
          </div>
        </div>
      </article>`;
  }

  function renderStoryRail(containerId, activeCat, onSelect) {
    const rail = document.getElementById(containerId);
    if (!rail || !C.categories) return;
    rail.innerHTML = C.categories
      .map(
        (cat) => `
        <button type="button" class="story-item${cat.id === activeCat ? " active" : ""}" data-story-cat="${esc(cat.id)}">
          <span class="story-ring">
            <img src="${esc(cat.image)}" alt="${esc(cat.label)}" width="72" height="72" />
          </span>
          <span class="story-label">${esc(cat.label)}</span>
        </button>`
      )
      .join("");
    rail.querySelectorAll("[data-story-cat]").forEach((btn) => {
      btn.addEventListener("click", () => onSelect(btn.dataset.storyCat));
    });
  }

  function initHomeCatalog() {
    const grid = document.getElementById("featured-grid");
    if (!grid) return;

    let activeCat = "All";

    function updateHome() {
      renderStoryRail("home-story-rail", activeCat, (cat) => {
        activeCat = cat;
        updateHome();
      });

      const items =
        activeCat === "All"
          ? C.products.filter((p) => p.featured).slice(0, 7)
          : C.products.filter((p) => p.category === activeCat);

      grid.innerHTML = (activeCat === "All" ? customizerTeaserCardHtml() : "") + items.map(productCardHtml).join("");
    }

    updateHome();
  }

  function initShop() {
    const grid = document.getElementById("shop-grid");
    if (!grid) return;

    const searchEl = document.getElementById("shop-search");
    const sortEl = document.getElementById("shop-sort");
    const countEl = document.getElementById("shop-count");

    const catIds = C.categories.map((c) => c.id);
    const params = new URLSearchParams(location.search);
    let activeCat = catIds.includes(params.get("cat")) ? params.get("cat") : "All";
    if (params.get("q") && searchEl) searchEl.value = params.get("q");

    function renderProducts() {
      renderStoryRail("shop-story-rail", activeCat, (cat) => {
        activeCat = cat;
        renderProducts();
      });

      const q = (searchEl?.value || "").trim().toLowerCase();
      const sort = sortEl?.value || "featured";
      const list = C.products.filter((p) => {
        const matchCat = activeCat === "All" || p.category === activeCat;
        const matchText =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q);
        return matchCat && matchText;
      });

      if (sort === "low-high") list.sort((a, b) => (a.price || Infinity) - (b.price || Infinity));
      else if (sort === "high-low") list.sort((a, b) => (b.price || 0) - (a.price || 0));
      else if (sort === "az") list.sort((a, b) => a.name.localeCompare(b.name));

      const more = document.getElementById("shop-cat-links");
      if (more) {
        const cat = C.categories.find((c) => c.id === activeCat);
        more.innerHTML = (cat?.links || [])
          .map(([href, label], i) => `<a class="btn ${i ? "btn-outline" : "btn-primary"} btn-pill" href="${href}">${esc(label)} &rarr;</a>`)
          .join("");
      }

      if (countEl) countEl.textContent = `${list.length} sign${list.length === 1 ? "" : "s"} shown`;
      grid.innerHTML =
        list.length > 0
          ? list.map(productCardHtml).join("")
          : `<div class="card" style="grid-column:1/-1"><p>No matching signs found. Try clearing your search or <a href="custom-neon-sign.html" style="color:var(--cyan);text-decoration:underline">create your own custom neon sign</a>.</p></div>`;
    }

    searchEl?.addEventListener("input", renderProducts);
    sortEl?.addEventListener("change", renderProducts);
    renderProducts();
  }

  function initFaq() {
    document.querySelectorAll(".faq-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".faq-item");
        const open = item.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(open));
        const sign = btn.querySelector("[data-faq-sign]");
        if (sign) sign.textContent = open ? "−" : "+";
      });
    });
  }

  function initContactForm() {
    const form = document.getElementById("inquiry-form");
    if (!form) return;
    const mailBtn = document.getElementById("send-email-btn");

    const buildMessage = () => {
      const name = document.getElementById("inq-name")?.value.trim() || "";
      const phone = document.getElementById("inq-phone")?.value.trim() || "";
      const type = document.getElementById("inq-type")?.value || "Custom Text Sign";
      const details = document.getElementById("inq-details")?.value.trim() || "";
      return `Hi ${C.brand},\nName: ${name}\nPhone: ${phone}\nSign Type: ${type}\nDetails: ${details}`;
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      window.open(waUrl(buildMessage()), "_blank", "noopener");
    });

    mailBtn?.addEventListener("click", () => {
      const subject = `Custom Neon Quote Inquiry - ${C.brand}`;
      location.href = `mailto:${C.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildMessage())}`;
    });
  }

  // Gallery clips: tap to pause/play; no autoplay for visitors who prefer reduced motion.
  function initWorkVideos() {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll(".work-media video").forEach((v) => {
      if (still) { v.pause(); v.removeAttribute("autoplay"); v.controls = true; return; }
      v.addEventListener("click", () => (v.paused ? v.play() : v.pause()));
    });
  }

  function initAnalytics() {
    const ga4Id = C.analytics && C.analytics.ga4Id;
    const adsId = C.analytics && C.analytics.googleAdsId;
    const primaryId = ga4Id || adsId;
    if (primaryId) {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(primaryId);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      function gtag(){ window.dataLayer.push(arguments); }
      window.gtag = window.gtag || gtag;
      gtag("js", new Date());
      if (ga4Id) gtag("config", ga4Id, { anonymize_ip: true });
      if (adsId) gtag("config", adsId);
    }

    const track = (name, params) => {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    };

    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a) return;
      const href = a.getAttribute("href") || "";
      if (href.includes("wa.me")) {
        track("whatsapp_click", { link_url: href, page: location.pathname });
      } else if (href.startsWith("tel:")) {
        track("phone_click", { link_url: href, page: location.pathname });
      } else if (href.startsWith("mailto:")) {
        track("email_click", { link_url: href, page: location.pathname });
      } else if (href.includes("custom-neon-sign.html")) {
        track("design_click", { link_url: href, page: location.pathname });
      }
    });
  }

  function initSiteMobileNav() {
    document.querySelectorAll("[data-site-more]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("menu-toggle")?.click();
      });
    });
  }

  window.SWNeon = { esc, rupees, waUrl };

  document.addEventListener("DOMContentLoaded", () => {
    renderHeaderFooter();
    initSiteMobileNav();
    hydrateConfigFields();
    initHomeCatalog();
    initShop();
    initFaq();
    initContactForm();
    initWorkVideos();
    initAnalytics();
  });
})();
