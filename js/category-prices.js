/**
 * Neonix category-card prices
 * Reads the Small-size price directly from each product page's size selector.
 * Product pages remain the single source of truth; no category price is maintained here.
 */
(function () {
  "use strict";

  const cards = Array.from(document.querySelectorAll(".sp-card"));
  if (!cards.length) return;

  const pageRequests = new Map();
  const queue = [];
  const MAX_PARALLEL = 6;
  let active = 0;

  function formatRupees(value) {
    return "\u20B9" + Math.round(value).toLocaleString("en-IN");
  }

  function getProductSmallPrice(url) {
    if (pageRequests.has(url)) return pageRequests.get(url);

    const promise = new Promise((resolve, reject) => {
      queue.push({ url, resolve, reject });
      runQueue();
    });
    pageRequests.set(url, promise);
    return promise;
  }

  function runQueue() {
    while (active < MAX_PARALLEL && queue.length) {
      const task = queue.shift();
      active += 1;

      fetch(task.url, { cache: "no-store", credentials: "same-origin" })
        .then((response) => {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.text();
        })
        .then((html) => {
          const doc = new DOMParser().parseFromString(html, "text/html");
          const smallOption = doc.querySelector('.pdp-size-option[data-value="small"]');
          const price = Number(smallOption && smallOption.dataset.price);
          if (!Number.isFinite(price) || price <= 0) {
            throw new Error("Small-size product price was not found");
          }
          task.resolve(price);
        })
        .catch(task.reject)
        .finally(() => {
          active -= 1;
          runQueue();
        });
    }
  }

  cards.forEach((card) => {
    const link = card.querySelector('a[href$=".html"]');
    const output = card.querySelector(".sp-from strong, .sp-price [data-category-price]");
    if (!link || !output) return;

    const url = new URL(link.getAttribute("href"), document.baseURI);
    if (url.origin !== window.location.origin) return;

    output.textContent = "Loading…";
    output.setAttribute("aria-live", "polite");

    getProductSmallPrice(url.href)
      .then((price) => {
        output.textContent = formatRupees(price);
        output.dataset.synced = "true";
      })
      .catch((error) => {
        output.textContent = "View product";
        output.dataset.synced = "unavailable";
        console.warn("[Neonix] Could not load category-card price:", url.href, error);
      });
  });
})();
