/**
 * Order storage, admin auth, and email alert helpers.
 *
 * Paid / pending orders are stored in the ORDERS Durable Object (SQLite
 * storage). Email alerts are sent through Resend when RESEND_API_KEY is
 * configured in the Cloudflare Worker environment.
 *
 * Environment variables:
 *   ORDERS              - Durable Object binding (configured in wrangler.jsonc)
 *   RESEND_API_KEY      - Resend API key for order alert emails (secret)
 *   ORDER_FROM_EMAIL    - Optional sender, e.g. "Neonix Orders <orders@signageworks.in>"
 *   ORDER_NOTIFY_EMAILS - Optional comma-separated recipient override
 */
export const DEFAULT_NOTIFY_EMAILS = [
  "signageworksolution@gmail.com",
  "pankaj_thakur87@yahoo.com",
];

export const DEFAULT_ORDER_FROM_EMAIL = "Neonix Orders <orders@signageworks.in>";
export const SITE_URL = "https://neon.signageworks.in";
const ORDER_DO_NAME = "neonix-orders";
export const MAX_PREVIEW_DATA_URL_CHARS = 360000;
export const MAX_PREVIEW_BASE64_CHARS = 350000;
const MAX_PREVIEW_BYTES = Math.floor((MAX_PREVIEW_BASE64_CHARS * 3) / 4);
const MIN_PREVIEW_BYTES = 64;
export const MAX_FACTORY_PDF_DATA_URL_CHARS = 1600000;
export const MAX_FACTORY_PDF_BASE64_CHARS = 1590000;
const MAX_FACTORY_PDF_BYTES = Math.floor((MAX_FACTORY_PDF_BASE64_CHARS * 3) / 4);
const MIN_FACTORY_PDF_BYTES = 64;

function normalizePreviewMime(value) {
  const mime = String(value || "").trim().toLowerCase();
  if (mime === "image/png" || mime === "image/jpeg") return mime;
  if (mime === "image/jpg") return "image/jpeg";
  return "";
}

function base64DecodedBytes(data) {
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return Math.floor((data.length * 3) / 4) - padding;
}

function normalizePreviewBase64(value, maxChars = MAX_PREVIEW_BASE64_CHARS) {
  const data = String(value || "").replace(/\s+/g, "");
  if (!data || data.length > maxChars || data.length % 4 !== 0) return "";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return "";
  const bytes = base64DecodedBytes(data);
  if (bytes < MIN_PREVIEW_BYTES || bytes > MAX_PREVIEW_BYTES) return "";
  return data;
}

export function parsePreviewDataUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_PREVIEW_DATA_URL_CHARS) return null;
  const match = /^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  if (!match) return null;
  const mime = normalizePreviewMime(match[1]);
  if (!mime) return null;
  const data = normalizePreviewBase64(match[2]);
  if (!data) return null;
  return { mime, data, bytes: base64DecodedBytes(data) };
}

export function parseStoredPreview(mime, data) {
  const normalizedMime = normalizePreviewMime(mime);
  if (!normalizedMime) return null;
  const clean = normalizePreviewBase64(data);
  if (!clean) return null;
  return { mime: normalizedMime, data: clean, bytes: base64DecodedBytes(clean) };
}

function normalizeFactoryPdfBase64(value) {
  const data = String(value || "").replace(/\s+/g, "");
  if (!data || data.length > MAX_FACTORY_PDF_BASE64_CHARS || data.length % 4 !== 0) return "";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return "";
  const bytes = base64DecodedBytes(data);
  if (bytes < MIN_FACTORY_PDF_BYTES || bytes > MAX_FACTORY_PDF_BYTES) return "";
  return data;
}

export function parseFactoryPdfDataUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_FACTORY_PDF_DATA_URL_CHARS) return null;
  const match = /^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) return null;
  const data = normalizeFactoryPdfBase64(match[1]);
  if (!data) return null;
  return { mime: "application/pdf", data, bytes: base64DecodedBytes(data) };
}

export function parseStoredFactoryPdf(mime, data) {
  if (String(mime || "").trim().toLowerCase() !== "application/pdf") return null;
  const clean = normalizeFactoryPdfBase64(data);
  if (!clean) return null;
  return { mime: "application/pdf", data: clean, bytes: base64DecodedBytes(clean) };
}

export function cleanLine(value, maxLength) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function digitsOnly(value, maxLength) {
  const digits = String(value == null ? "" : value).replace(/\D/g, "");
  return maxLength ? digits.slice(0, maxLength) : digits;
}

export function toMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(0, Math.min(1000000, n)) * 100) / 100;
}

export function formatMoney(value) {
  const amount = toMoney(value);
  return `\u20b9${amount.toLocaleString("en-IN", {
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  })}`;
}

export function mapCashfreeOrderStatus(orderStatus) {
  const status = String(orderStatus || "").trim().toUpperCase();
  if (status === "PAID") return "PAID";
  if (status === "EXPIRED") return "EXPIRED";
  if (status === "TERMINATED" || status === "TERMINATION_REQUESTED") return "TERMINATED";
  if (status === "FAILED") return "FAILED";
  return "PENDING";
}

export function isOrderRef(value) {
  return /^[A-Za-z0-9_-]{3,60}$/.test(String(value || "").trim());
}

/**
 * Build a safe snapshot of the cart/customer data sent to create-payment.
 */
export function normalizeOrderSnapshot(payload, { orderRef, amount, payMode }) {
  const rawItems = Array.isArray(payload?.items) ? payload.items.slice(0, 20) : [];
  const items = rawItems
    .map((item) => {
      const preview = parsePreviewDataUrl(item?.preview);
      const factoryPdf = parseFactoryPdfDataUrl(item?.factoryPdf);
      return {
        id: cleanLine(item?.id, 80),
        name: cleanLine(item?.name, 180) || "Item",
        price: toMoney(item?.price),
        size: cleanLine(item?.size, 120),
        color: cleanLine(item?.color, 80),
        customText: cleanLine(item?.customText, 300),
        image: cleanLine(item?.image, 240),
        url: cleanLine(item?.url, 240),
        preview: preview ? `data:${preview.mime};base64,${preview.data}` : "",
        factoryPdf: factoryPdf ? `data:application/pdf;base64,${factoryPdf.data}` : "",
        qty: Math.max(1, Math.min(50, Math.trunc(Number(item?.qty) || 1))),
      };
    })
    .filter((item) => item.name);

  const customer = payload?.customer && typeof payload.customer === "object" ? payload.customer : {};
  const payable = toMoney(amount);
  const itemsTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const orderTotal = items.length ? toMoney(itemsTotal) : payable;

  return {
    ok: true,
    order: {
      orderRef: String(orderRef || "").trim(),
      customer: {
        name: cleanLine(customer.name, 100),
        phone: digitsOnly(customer.phone).slice(-10),
        email: cleanLine(customer.email, 120),
        address: cleanLine(customer.address, 300),
        city: cleanLine(customer.city, 100),
        pin: digitsOnly(customer.pin, 6),
        state: cleanLine(customer.state, 80),
        location: cleanLine(customer.location, 500),
      },
      items,
      orderTotal,
      payable,
      mode: payMode === "advance50" ? "advance50" : "full",
    },
  };
}

function orderStorePath(path) {
  return `https://orders.internal${path}`;
}

async function orderStoreRequest(env, path, { method = "GET", body } = {}) {
  const binding = env && env.ORDERS;
  if (!binding || typeof binding.idFromName !== "function" || typeof binding.get !== "function") {
    throw new Error("Orders storage is not configured (missing ORDERS Durable Object binding).");
  }

  const stub = binding.get(binding.idFromName(ORDER_DO_NAME));
  const init = {
    method,
    headers: { Accept: "application/json" },
  };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const response = await stub.fetch(orderStorePath(path), init);
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data || data.ok === false) {
    throw new Error((data && data.error) || `Orders storage returned HTTP ${response.status}.`);
  }
  return data;
}

export async function savePendingOrder(env, order) {
  return orderStoreRequest(env, "/pending", {
    method: "POST",
    body: {
      orderRef: order.orderRef,
      customer: order.customer,
      items: order.items,
      orderTotal: order.orderTotal,
      payable: order.payable,
      mode: order.mode,
    },
  });
}

export async function markOrderPaid(env, payment) {
  return orderStoreRequest(env, "/paid", {
    method: "POST",
    body: {
      orderRef: payment.orderRef,
      paymentId: payment.paymentId || "",
      paymentStatus: payment.paymentStatus || "SUCCESS",
      paymentMethod: payment.paymentMethod || "",
      paidAmount: toMoney(payment.paidAmount),
      paidAt: payment.paidAt || "",
      orderStatus: payment.orderStatus || "PAID",
    },
  });
}

export async function updateOrderStatus(env, update) {
  return orderStoreRequest(env, "/status", {
    method: "POST",
    body: {
      orderRef: update.orderRef,
      status: update.status || "PENDING",
      paymentStatus: update.paymentStatus || "",
    },
  });
}

export async function listOrders(env, limit = 250) {
  return orderStoreRequest(env, `/list?limit=${encodeURIComponent(limit)}`, { method: "GET" });
}

export async function getOrderPreview(env, orderRef, itemIndex) {
  return orderStoreRequest(
    env,
    `/preview?orderRef=${encodeURIComponent(orderRef)}&item=${encodeURIComponent(itemIndex)}`,
    { method: "GET" }
  );
}

export async function listPendingOrders(env, limit = 15) {
  return orderStoreRequest(env, `/pending-list?limit=${encodeURIComponent(limit)}`, { method: "GET" });
}

export async function setOrderFulfilled(env, orderRef, fulfilled) {
  return orderStoreRequest(env, "/fulfilled", {
    method: "POST",
    body: { orderRef, fulfilled: Boolean(fulfilled) },
  });
}

export function resolveNotifyEmails(env) {
  const raw = String((env && env.ORDER_NOTIFY_EMAILS) || "").trim();
  const parsed = raw
    ? raw
        .split(/[\s,;]+/)
        .map((value) => value.trim())
        .filter((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    : [];
  const recipients = parsed.length ? parsed : DEFAULT_NOTIFY_EMAILS.slice();
  return Array.from(new Set(recipients.map((value) => value.toLowerCase())));
}

export function resolveFromEmail(env) {
  return String((env && env.ORDER_FROM_EMAIL) || "").trim() || DEFAULT_ORDER_FROM_EMAIL;
}

export function emailAlertsConfigured(env) {
  return Boolean(String((env && env.RESEND_API_KEY) || "").trim());
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function itemPreviewUrl(item) {
  const raw = String(item?.url || "").trim();
  if (!raw || raw.startsWith("//") || raw.includes("..") || !/^[A-Za-z0-9._/-]+$/.test(raw)) {
    return "";
  }
  return `${SITE_URL}/${raw.replace(/^\/+/, "")}`;
}

function itemImageUrl(item) {
  const raw = String(item?.image || "").trim();
  if (!raw || raw.startsWith("data:") || raw.startsWith("//") || raw.includes("..") || !/^[A-Za-z0-9._/-]+$/.test(raw)) {
    return "";
  }
  if (String(item?.id || "").startsWith("custom-neon-") && raw === "images/logo-neon-og.jpg") {
    return "";
  }
  return `${SITE_URL}/${raw.replace(/^\/+/, "")}`;
}

function locationPreviewUrl(location) {
  const raw = String(location || "").trim();
  return /^https?:\/\//i.test(raw) ? raw : "";
}

function orderBalance(order) {
  if ((order.mode || "full") !== "advance50") return 0;
  const total = Number(order.orderTotal ?? order.payable ?? 0);
  const paid = Number(order.paidAmount || order.payable || 0);
  return Math.max(0, Math.round((total - paid) * 100) / 100);
}

function itemsSummary(items) {
  if (!Array.isArray(items) || !items.length) return "Order details unavailable";
  if (items.length === 1) {
    const item = items[0];
    const prefix = Number(item.qty) > 1 ? `${item.qty} \u00d7 ` : "";
    return `${prefix}${item.name}`.slice(0, 110);
  }
  return `${items.length} items`;
}

export function buildOrderEmail(order, env = {}) {
  const customer = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const total = Number(order.orderTotal ?? 0);
  const amountPaid = Number(order.paidAmount || order.payable || total);
  const balance = orderBalance(order);
  const modeLabel = order.mode === "advance50" ? "50% advance + 50% on delivery" : "100% online";
  const recipients = resolveNotifyEmails(env);
  const dashboardUrl = `${SITE_URL}/admin-orders.html`;
  const shipLine = [
    customer.address,
    customer.city,
    customer.state,
    customer.pin ? `PIN ${customer.pin}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const mapUrl = locationPreviewUrl(customer.location);
  const waNumber = digitsOnly(customer.phone).length === 10 ? `91${digitsOnly(customer.phone)}` : "";
  const subject = `New PAID order ${order.orderRef} \u2014 ${formatMoney(amountPaid)} \u2014 ${itemsSummary(items)}`;

  const previewByIndex = new Map();
  if (Array.isArray(order.previews)) {
    order.previews.forEach((entry) => {
      const index = Number(entry?.itemIndex);
      if (!Number.isInteger(index) || index < 0) return;
      const parsed = parseStoredPreview(entry?.mime, entry?.data) || parsePreviewDataUrl(entry?.dataUrl);
      if (parsed) previewByIndex.set(index, parsed);
    });
  }
  const pdfByIndex = new Map();
  if (Array.isArray(order.pdfs)) {
    order.pdfs.forEach((entry) => {
      const index = Number(entry?.itemIndex);
      if (!Number.isInteger(index) || index < 0) return;
      const parsed =
        parseStoredFactoryPdf(entry?.mime, entry?.data) || parseFactoryPdfDataUrl(entry?.dataUrl);
      if (parsed) pdfByIndex.set(index, parsed);
    });
  }

  const safeRef = String(order.orderRef || "order").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48) || "order";
  const attachments = [];
  const emailItems = items.map((item, index) => {
    const preview = previewByIndex.get(index) || parsePreviewDataUrl(item?.preview);
    const factoryPdf = pdfByIndex.get(index) || parseFactoryPdfDataUrl(item?.factoryPdf);
    const pageUrl = itemPreviewUrl(item);
    const imageUrl = itemImageUrl(item);
    const ext = preview ? (preview.mime === "image/png" ? "png" : "jpg") : "";
    const attachmentFilename = preview ? `neonix-${safeRef}-item-${index + 1}-preview.${ext}` : "";
    const pdfFilename = factoryPdf ? `neonix-${safeRef}-item-${index + 1}-factory.pdf` : "";
    const contentId = preview ? `neonix-order-${index + 1}-preview` : "";
    if (preview) {
      attachments.push({
        filename: attachmentFilename,
        content: preview.data,
        content_type: preview.mime,
        content_id: contentId,
      });
    }
    if (factoryPdf) {
      attachments.push({
        filename: pdfFilename,
        content: factoryPdf.data,
        content_type: factoryPdf.mime,
      });
    }
    return { item, index, preview, factoryPdf, pdfFilename, pageUrl, imageUrl, attachmentFilename, contentId };
  });

  const itemLines = emailItems.length
    ? emailItems
        .map(({ item, preview, factoryPdf, pdfFilename, pageUrl, imageUrl, attachmentFilename }) => {
          const qty = Number(item.qty) || 1;
          const lineTotal = toMoney(Number(item.price) * qty);
          const options = [item.size, item.color, item.customText ? `Custom text: ${item.customText}` : ""]
            .filter(Boolean)
            .join(", ");
          const details = [];
          if (preview) details.push(`  Preview image attached: ${attachmentFilename}`);
          if (factoryPdf) details.push(`  Factory PDF attached: ${pdfFilename} (1:1 mm, CUT + NEON layers)`);
          if (pageUrl) details.push(`  Product / design page: ${pageUrl}`);
          else if (imageUrl && !preview) details.push(`  Product image: ${imageUrl}`);
          return `- ${qty} \u00d7 ${item.name}${options ? ` (${options})` : ""} \u2014 ${formatMoney(lineTotal)}${details.length ? `\n${details.join("\n")}` : ""}`;
        })
        .join("\n")
    : "- Order item details were not available in the saved order record.";

  const textLines = [
    "NEW PAID ORDER \u2014 ACTION REQUIRED",
    "",
    `Order reference: ${order.orderRef}`,
    `Payment ID: ${order.paymentId || "Pending from Cashfree"}`,
    `Payment status: ${order.paymentStatus || "PAID"}`,
    `Order status: ${order.status || "PAID"}`,
    `Order time: ${order.createdAt || ""}`,
    "",
    "ITEMS TO MAKE / SHIP",
    itemLines,
    "",
    `Order total: ${formatMoney(total)}`,
    `Payment option: ${modeLabel}`,
    `Paid online: ${formatMoney(amountPaid)}`,
    ...(order.mode === "advance50" ? [`Balance due on delivery: ${formatMoney(balance)}`] : []),
    "",
    "CUSTOMER & DELIVERY",
    `Name: ${customer.name || ""}`,
    `Phone: ${customer.phone || ""}`,
    `Email: ${customer.email || ""}`,
    `Address: ${shipLine || ""}`,
    ...(mapUrl ? [`Location pin: ${mapUrl}`] : []),
    ...(waNumber ? [`WhatsApp: https://wa.me/${waNumber}`] : []),
    "",
    `Fulfillment dashboard: ${dashboardUrl}`,
    "",
    "Keep this order reference/payment ID for your records before fabrication or shipping.",
  ];

  const itemRows = emailItems.length
    ? emailItems
        .map(({ item, preview, factoryPdf, pdfFilename, pageUrl, imageUrl, attachmentFilename, contentId }) => {
          const qty = Number(item.qty) || 1;
          const lineTotal = toMoney(Number(item.price) * qty);
          const meta = [
            item.size ? `Size: ${escapeHtml(item.size)}` : "",
            item.color ? `Colour: ${escapeHtml(item.color)}` : "",
            item.customText ? `Custom text: <strong>${escapeHtml(item.customText)}</strong>` : "",
          ]
            .filter(Boolean)
            .join(" &middot; ");
          const imageBlock = preview
            ? `<div style="margin-top:8px"><img src="cid:${escapeHtml(contentId)}" alt="Customer custom neon sign preview" width="240" style="display:block;width:240px;max-width:100%;height:auto;border:1px solid #e5e7eb;border-radius:10px" /><div style="margin-top:4px;font-size:11px;color:#6b7280;line-height:1.4">Customer design preview &middot; attached as ${escapeHtml(attachmentFilename)} &middot; verify wording and colour before fabrication</div></div>`
            : imageUrl
              ? `<div style="margin-top:8px"><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(item.name || "Product image")}" width="160" style="display:block;width:160px;max-width:100%;height:auto;border:1px solid #e5e7eb;border-radius:10px" /><div style="margin-top:4px;font-size:11px;color:#6b7280">Product reference image</div></div>`
              : "";
          const pdfBlock = factoryPdf
            ? `<div style="margin-top:6px;font-size:11px;color:#374151;line-height:1.45"><strong>Factory PDF attached:</strong> ${escapeHtml(pdfFilename)} <span style="color:#6b7280">&middot; 1:1 mm, CUT + NEON layers for production</span></div>`
            : "";
          return `<tr>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;vertical-align:top">
              <div style="font-weight:700;color:#111827">${escapeHtml(item.name)}</div>
              ${meta ? `<div style="margin-top:4px;font-size:12px;color:#4b5563;line-height:1.5">${meta}</div>` : ""}
              ${imageBlock}
              ${pdfBlock}
              ${pageUrl ? `<div style="margin-top:6px;font-size:12px"><a href="${escapeHtml(pageUrl)}" style="color:#0f766e">View product / design page</a></div>` : ""}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;vertical-align:top">${qty}</td>
            <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;white-space:nowrap;vertical-align:top">${escapeHtml(formatMoney(lineTotal))}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="3" style="padding:10px 8px;border-bottom:1px solid #e5e7eb;color:#6b7280">Order item details were not available in the saved order record.</td></tr>`;

  const html = `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f5f5f7;font-family:Arial,Helvetica,sans-serif;color:#111827">
  <div style="max-width:680px;margin:0 auto;padding:24px 14px">
    <div style="background:#0f0f1a;border-radius:14px 14px 0 0;padding:20px 22px;color:#ffffff">
      <div style="font-size:12px;letter-spacing:1.5px;color:#2ed36b;font-weight:700">NEONIX \u00b7 NEW PAID ORDER</div>
      <div style="font-size:22px;font-weight:700;margin-top:6px">Action required: fulfill this order</div>
      <div style="margin-top:6px;color:#d1d5db;font-size:13px">Order ${escapeHtml(order.orderRef)} &middot; ${escapeHtml(order.createdAt || "")}</div>
    </div>
    <div style="background:#ffffff;border-radius:0 0 14px 14px;padding:22px">
      <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:12px 14px;margin-bottom:18px">
        <strong style="color:#065f46">Payment received: ${escapeHtml(formatMoney(amountPaid))}</strong>
        <div style="font-size:13px;color:#047857;margin-top:4px">${escapeHtml(modeLabel)}${order.mode === "advance50" ? ` &middot; Balance due on delivery: <strong>${escapeHtml(formatMoney(balance))}</strong>` : ""}</div>
        <div style="font-size:12px;color:#047857;margin-top:4px">Cashfree Payment ID: ${escapeHtml(order.paymentId || "Pending")} &middot; Status: ${escapeHtml(order.status || "PAID")}</div>
      </div>

      <h2 style="font-size:16px;margin:0 0 8px">Items to make / ship</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px">
        <thead><tr style="background:#f3f4f6;color:#374151;font-size:12px;text-align:left"><th style="padding:8px">Item</th><th style="padding:8px;text-align:center">Qty</th><th style="padding:8px;text-align:right">Amount</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
      <div style="margin-top:12px;font-size:14px;text-align:right">
        <div>Order total: <strong>${escapeHtml(formatMoney(total))}</strong></div>
        <div>Paid online: <strong>${escapeHtml(formatMoney(amountPaid))}</strong></div>
        ${order.mode === "advance50" ? `<div>Balance on delivery: <strong>${escapeHtml(formatMoney(balance))}</strong></div>` : ""}
      </div>

      <h2 style="font-size:16px;margin:22px 0 8px">Customer &amp; delivery</h2>
      <div style="font-size:14px;line-height:1.65">
        <div><strong>${escapeHtml(customer.name || "Customer")}</strong></div>
        <div>Phone: ${customer.phone ? `<a href="tel:+91${escapeHtml(digitsOnly(customer.phone).slice(-10))}" style="color:#0f766e">${escapeHtml(customer.phone)}</a>` : ""}</div>
        <div>Email: ${customer.email ? `<a href="mailto:${escapeHtml(customer.email)}" style="color:#0f766e">${escapeHtml(customer.email)}</a>` : ""}</div>
        <div>Address: ${escapeHtml(shipLine)}</div>
        ${mapUrl ? `<div><a href="${escapeHtml(mapUrl)}" style="color:#0f766e">Open location pin</a></div>` : ""}
        ${waNumber ? `<div><a href="https://wa.me/${waNumber}" style="color:#0f766e">WhatsApp customer</a></div>` : ""}
      </div>

      <div style="margin-top:22px;text-align:center">
        <a href="${dashboardUrl}" style="display:inline-block;background:#0f0f1a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:700;font-size:14px">Open Orders Dashboard</a>
      </div>
      <p style="font-size:12px;color:#6b7280;margin:16px 0 0;text-align:center">This alert is generated only after Cashfree confirms the payment. Check the dashboard for full details and to mark the order fulfilled.</p>
    </div>
  </div>
</body></html>`;

  const message = {
    from: resolveFromEmail(env),
    to: recipients,
    replyTo: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email || "") ? customer.email : "",
    subject,
    text: textLines.join("\n"),
    html,
  };
  if (attachments.length) message.attachments = attachments;
  return message;
}

async function sendOrderEmail(env, order) {
  const apiKey = String((env && env.RESEND_API_KEY) || "").trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "RESEND_API_KEY is not configured in the Cloudflare Worker environment.",
    };
  }

  const message = buildOrderEmail(order, env);
  if (!message.to.length) {
    return { ok: false, error: "No order notification recipients are configured." };
  }

  const payload = {
    from: message.from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  };
  if (message.replyTo) payload.reply_to = message.replyTo;
  if (Array.isArray(message.attachments) && message.attachments.length) {
    payload.attachments = message.attachments;
  }

  const resendUrl =
    String((env && env.RESEND_API_URL) || "").trim() || "https://api.resend.com/emails";

  try {
    const response = await fetch(resendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(12000) : undefined,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      const detail = data?.message || data?.error || `Resend returned HTTP ${response.status}`;
      return { ok: false, error: String(detail).slice(0, 300) };
    }
    return { ok: true, id: String(data?.id || "") };
  } catch (error) {
    const detail = error && error.message ? error.message : "Could not reach Resend.";
    return { ok: false, error: String(detail).slice(0, 300) };
  }
}

/**
 * Send one idempotent paid-order email alert. Concurrent calls (for example
 * webhook + browser return) are deduplicated by the Durable Object claim.
 */
export async function sendPaidOrderAlert(env, orderRef, { force = false } = {}) {
  const ref = String(orderRef || "").trim();
  if (!isOrderRef(ref)) return { ok: false, sent: false, error: "Invalid order reference." };

  let claim;
  try {
    claim = await orderStoreRequest(env, "/claim-notify", {
      method: "POST",
      body: { orderRef: ref, force: Boolean(force) },
    });
  } catch (error) {
    console.error("Could not claim order notification:", ref, error && error.message);
    return { ok: false, sent: false, error: (error && error.message) || "Order storage unavailable." };
  }

  if (!claim.claimed) {
    if (claim.reason === "not-paid") {
      return { ok: false, sent: false, error: "Only paid orders can trigger an email alert." };
    }
    if (claim.reason === "already-sent") {
      return { ok: true, sent: false, skipped: true, reason: "already-sent" };
    }
    return { ok: true, sent: false, skipped: true, reason: claim.reason || "in-progress" };
  }

  const result = await sendOrderEmail(env, claim.order);
  try {
    await orderStoreRequest(env, "/notify-result", {
      method: "POST",
      body: {
        orderRef: ref,
        ok: Boolean(result.ok),
        error: result.ok ? "" : result.error || "Email send failed.",
      },
    });
  } catch (error) {
    console.error("Could not save order notification result:", ref, error && error.message);
  }

  if (!result.ok) {
    console.error("Order email alert failed:", ref, result.error);
    return { ok: false, sent: false, error: result.error || "Email send failed." };
  }
  return { ok: true, sent: true, id: result.id || "" };
}

/* -------------------------------------------------------------------------- */
/* Internal helpers used by OrdersStore (worker.js)                           */
/* -------------------------------------------------------------------------- */

export function orderRowToRecord(row) {
  if (!row) return null;
  let data = {};
  try {
    data = row.data ? JSON.parse(row.data) : {};
  } catch {
    data = {};
  }
  return {
    orderRef: String(row.order_ref || ""),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || ""),
    status: String(row.status || "PENDING"),
    paymentStatus: String(row.payment_status || ""),
    paymentId: String(row.payment_id || ""),
    paymentMethod: String(row.payment_method || ""),
    paidAt: String(row.paid_at || ""),
    paidAmount: Number(row.paid_amount || 0),
    orderTotal: Number(row.order_total || 0),
    payable: Number(row.payable || 0),
    mode: row.mode === "advance50" ? "advance50" : "full",
    fulfilled: Boolean(row.fulfilled),
    notifiedAt: String(row.notified_at || ""),
    notifyAttemptedAt: String(row.notify_attempted_at || ""),
    notifyError: String(row.notify_error || ""),
    customer: data && typeof data.customer === "object" && data.customer ? data.customer : {},
    items: data && Array.isArray(data.items) ? data.items : [],
    previews: [],
    pdfs: [],
    unmatched: Boolean(data && data.unmatched),
  };
}

export function ordersStoreJson(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export function ordersStoreError(error, status = 400) {
  return ordersStoreJson({ ok: false, error: String(error || "Invalid request.") }, status);
}
