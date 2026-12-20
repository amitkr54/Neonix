import { DurableObject } from "cloudflare:workers";
import { onRequestPost as createPayment } from "./functions/api/create-payment.js";
import { onRequestGet as verifyPayment } from "./functions/api/verify-payment.js";
import { onRequestPost as cashfreeWebhook } from "./functions/api/cashfree-webhook.js";
import {
  onRequestGet as adminOrdersGet,
  onRequestPost as adminOrdersPost,
  onRequestPreviewGet as adminOrderPreviewGet,
} from "./functions/api/admin-orders.js";
import {
  cleanLine,
  isOrderRef,
  orderRowToRecord,
  ordersStoreError,
  ordersStoreJson,
  parseFactoryPdfDataUrl,
  parsePreviewDataUrl,
  toMoney,
} from "./functions/_lib/orders.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

const NOTIFY_CLAIM_MS = 2 * 60 * 1000;

export class OrdersStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        order_ref TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING',
        payment_status TEXT NOT NULL DEFAULT '',
        payment_id TEXT NOT NULL DEFAULT '',
        payment_method TEXT NOT NULL DEFAULT '',
        paid_at TEXT NOT NULL DEFAULT '',
        paid_amount REAL NOT NULL DEFAULT 0,
        order_total REAL NOT NULL DEFAULT 0,
        payable REAL NOT NULL DEFAULT 0,
        mode TEXT NOT NULL DEFAULT 'full',
        fulfilled INTEGER NOT NULL DEFAULT 0,
        data TEXT NOT NULL,
        notified_at TEXT,
        notify_attempted_at TEXT,
        notify_error TEXT NOT NULL DEFAULT ''
      )
    `);
    this.sql.exec("CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)");
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS order_previews (
        order_ref TEXT NOT NULL,
        item_index INTEGER NOT NULL,
        mime TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (order_ref, item_index)
      )
    `);
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS order_pdfs (
        order_ref TEXT NOT NULL,
        item_index INTEGER NOT NULL,
        mime TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (order_ref, item_index)
      )
    `);
  }

  getRow(orderRef) {
    return (
      this.sql
        .exec("SELECT * FROM orders WHERE order_ref = ?", orderRef)
        .toArray()[0] || null
    );
  }

  getPreviewRows(orderRef, { withData = false } = {}) {
    const rows = this.sql
      .exec(
        withData
          ? "SELECT item_index, mime, data FROM order_previews WHERE order_ref = ? ORDER BY item_index"
          : "SELECT item_index, mime FROM order_previews WHERE order_ref = ? ORDER BY item_index",
        orderRef
      )
      .toArray();
    return rows.map((row) => ({
      itemIndex: Number(row.item_index),
      mime: String(row.mime),
      ...(withData ? { data: String(row.data) } : {}),
    }));
  }

  getPreviewMetaByOrder() {
    const rows = this.sql
      .exec("SELECT order_ref, item_index, mime FROM order_previews ORDER BY order_ref, item_index")
      .toArray();
    const map = new Map();
    rows.forEach((row) => {
      const ref = String(row.order_ref);
      if (!map.has(ref)) map.set(ref, []);
      map.get(ref).push({ itemIndex: Number(row.item_index), mime: String(row.mime) });
    });
    return map;
  }

  getPdfRows(orderRef, { withData = false } = {}) {
    const rows = this.sql
      .exec(
        withData
          ? "SELECT item_index, mime, data FROM order_pdfs WHERE order_ref = ? ORDER BY item_index"
          : "SELECT item_index, mime FROM order_pdfs WHERE order_ref = ? ORDER BY item_index",
        orderRef
      )
      .toArray();
    return rows.map((row) => ({
      itemIndex: Number(row.item_index),
      mime: String(row.mime),
      ...(withData ? { data: String(row.data) } : {}),
    }));
  }

  getPdfMetaByOrder() {
    const rows = this.sql
      .exec("SELECT order_ref, item_index, mime FROM order_pdfs ORDER BY order_ref, item_index")
      .toArray();
    const map = new Map();
    rows.forEach((row) => {
      const ref = String(row.order_ref);
      if (!map.has(ref)) map.set(ref, []);
      map.get(ref).push({ itemIndex: Number(row.item_index), mime: String(row.mime) });
    });
    return map;
  }

  getRecord(orderRef, { previewData = false, pdfData = false } = {}) {
    const record = orderRowToRecord(this.getRow(orderRef));
    if (record) {
      record.previews = this.getPreviewRows(orderRef, { withData: previewData });
      record.pdfs = this.getPdfRows(orderRef, { withData: pdfData });
    }
    return record;
  }

  handlePending(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");

    const existing = this.getRow(orderRef);
    if (existing && existing.status === "PAID") {
      return ordersStoreJson({ ok: true, order: this.getRecord(orderRef), skipped: "paid" });
    }

    const now = new Date().toISOString();
    const orderTotal = toMoney(body.orderTotal);
    const payable = toMoney(body.payable);
    const mode = body.mode === "advance50" ? "advance50" : "full";
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items = rawItems.map((item) => {
      if (!item || typeof item !== "object") return {};
      const copy = { ...item };
      delete copy.preview;
      delete copy.factoryPdf;
      return copy;
    });
    const previews = [];
    const pdfs = [];
    rawItems.forEach((item, index) => {
      const parsedPreview = parsePreviewDataUrl(item && item.preview);
      if (parsedPreview) {
        previews.push({ itemIndex: index, mime: parsedPreview.mime, data: parsedPreview.data });
      }
      const parsedPdf = parseFactoryPdfDataUrl(item && item.factoryPdf);
      if (parsedPdf) {
        pdfs.push({ itemIndex: index, mime: parsedPdf.mime, data: parsedPdf.data });
      }
    });
    const data = JSON.stringify({
      customer: body.customer && typeof body.customer === "object" ? body.customer : {},
      items,
    });

    if (existing) {
      this.sql.exec(
        `UPDATE orders SET
          updated_at = ?, status = 'PENDING', payment_status = '', payment_id = '',
          payment_method = '', paid_at = '', paid_amount = 0, order_total = ?,
          payable = ?, mode = ?, fulfilled = 0, data = ?, notified_at = NULL,
          notify_attempted_at = NULL, notify_error = ''
        WHERE order_ref = ?`,
        now,
        orderTotal,
        payable,
        mode,
        data,
        orderRef
      );
    } else {
      this.sql.exec(
        `INSERT INTO orders
          (order_ref, created_at, updated_at, status, order_total, payable, mode, data)
        VALUES (?, ?, ?, 'PENDING', ?, ?, ?, ?)`,
        orderRef,
        now,
        now,
        orderTotal,
        payable,
        mode,
        data
      );
    }

    this.sql.exec("DELETE FROM order_previews WHERE order_ref = ?", orderRef);
    previews.forEach((preview) => {
      this.sql.exec(
        "INSERT INTO order_previews (order_ref, item_index, mime, data, created_at) VALUES (?, ?, ?, ?, ?)",
        orderRef,
        preview.itemIndex,
        preview.mime,
        preview.data,
        now
      );
    });
    this.sql.exec("DELETE FROM order_pdfs WHERE order_ref = ?", orderRef);
    pdfs.forEach((pdf) => {
      this.sql.exec(
        "INSERT INTO order_pdfs (order_ref, item_index, mime, data, created_at) VALUES (?, ?, ?, ?, ?)",
        orderRef,
        pdf.itemIndex,
        pdf.mime,
        pdf.data,
        now
      );
    });

    return ordersStoreJson({ ok: true, order: this.getRecord(orderRef) });
  }

  handlePaid(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");

    const now = new Date().toISOString();
    const existing = this.getRow(orderRef);
    const paymentId = cleanLine(body.paymentId, 100);
    const paymentStatus = cleanLine(body.paymentStatus, 40) || "SUCCESS";
    const paymentMethod = cleanLine(body.paymentMethod, 60);
    const paidAt = cleanLine(body.paidAt, 60) || now;
    const paidAmount = toMoney(body.paidAmount);

    if (!existing) {
      const fallbackAmount = paidAmount || 0;
      const data = JSON.stringify({ customer: {}, items: [], unmatched: true });
      this.sql.exec(
        `INSERT INTO orders
          (order_ref, created_at, updated_at, status, payment_status, payment_id,
           payment_method, paid_at, paid_amount, order_total, payable, mode, data)
        VALUES (?, ?, ?, 'PAID', ?, ?, ?, ?, ?, ?, ?, 'full', ?)`,
        orderRef,
        now,
        now,
        paymentStatus,
        paymentId,
        paymentMethod,
        paidAt,
        fallbackAmount,
        fallbackAmount,
        fallbackAmount,
        data
      );
      return ordersStoreJson({ ok: true, order: this.getRecord(orderRef), unmatched: true });
    }

    const finalPaid =
      paidAmount || Number(existing.payable || 0) || Number(existing.order_total || 0) || 0;
    const wasPaid = existing.status === "PAID";

    this.sql.exec(
      `UPDATE orders SET
        updated_at = ?, status = 'PAID', payment_status = ?,
        payment_id = CASE WHEN ? <> '' THEN ? ELSE payment_id END,
        payment_method = CASE WHEN ? <> '' THEN ? ELSE payment_method END,
        paid_amount = ?, paid_at = CASE WHEN paid_at <> '' THEN paid_at ELSE ? END
      WHERE order_ref = ?`,
      now,
      paymentStatus,
      paymentId,
      paymentId,
      paymentMethod,
      paymentMethod,
      finalPaid,
      paidAt,
      orderRef
    );

    return ordersStoreJson({
      ok: true,
      order: this.getRecord(orderRef),
      alreadyPaid: wasPaid,
    });
  }

  handleStatus(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");

    const existing = this.getRow(orderRef);
    if (!existing) return ordersStoreJson({ ok: true, found: false });
    if (existing.status === "PAID") {
      return ordersStoreJson({ ok: true, order: this.getRecord(orderRef), skipped: "paid" });
    }

    const allowed = ["PENDING", "EXPIRED", "TERMINATED", "FAILED"];
    const status = allowed.includes(body.status) ? body.status : "PENDING";
    const paymentStatus = cleanLine(body.paymentStatus, 40);

    this.sql.exec(
      "UPDATE orders SET updated_at = ?, status = ?, payment_status = ? WHERE order_ref = ?",
      new Date().toISOString(),
      status,
      paymentStatus,
      orderRef
    );
    return ordersStoreJson({ ok: true, order: this.getRecord(orderRef) });
  }

  handleList(url) {
    const rawLimit = Number(url.searchParams.get("limit"));
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(500, Math.trunc(rawLimit))) : 250;
    const rows = this.sql
      .exec("SELECT * FROM orders ORDER BY created_at DESC LIMIT ?", limit)
      .toArray();
    const previewMap = this.getPreviewMetaByOrder();
    const pdfMap = this.getPdfMetaByOrder();
    const orders = rows.map((row) => {
      const record = orderRowToRecord(row);
      if (record) {
        record.previews = previewMap.get(record.orderRef) || [];
        record.pdfs = pdfMap.get(record.orderRef) || [];
      }
      return record;
    });
    return ordersStoreJson({ ok: true, orders });
  }

  handlePendingList(url) {
    const rawLimit = Number(url.searchParams.get("limit"));
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.trunc(rawLimit))) : 15;
    const rows = this.sql
      .exec(
        "SELECT * FROM orders WHERE status = 'PENDING' ORDER BY created_at DESC LIMIT ?",
        limit
      )
      .toArray();
    return ordersStoreJson({ ok: true, orders: rows.map((row) => this.getRecord(row.order_ref)) });
  }

  handlePreview(url) {
    const orderRef = String(url.searchParams.get("orderRef") || "").trim();
    const rawItem = String(url.searchParams.get("item") || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");
    if (!/^\d{1,2}$/.test(rawItem)) return ordersStoreError("Invalid preview item.");
    const itemIndex = Number(rawItem);
    const row = this.sql
      .exec(
        "SELECT item_index, mime, data FROM order_previews WHERE order_ref = ? AND item_index = ?",
        orderRef,
        itemIndex
      )
      .toArray()[0];
    if (!row) return ordersStoreError("Preview not found.", 404);
    return ordersStoreJson({
      ok: true,
      preview: {
        itemIndex: Number(row.item_index),
        mime: String(row.mime),
        data: String(row.data),
      },
    });
  }

  handleClaimNotify(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");

    const row = this.getRow(orderRef);
    if (!row) return ordersStoreError("Order not found.", 404);
    if (row.status !== "PAID") {
      return ordersStoreJson({ ok: true, claimed: false, reason: "not-paid" });
    }

    const force = Boolean(body.force);
    const attemptedMs = Date.parse(row.notify_attempted_at || "");
    const nowMs = Date.now();

    if (!force && row.notified_at) {
      return ordersStoreJson({ ok: true, claimed: false, reason: "already-sent" });
    }
    if (
      !force &&
      Number.isFinite(attemptedMs) &&
      nowMs - attemptedMs >= 0 &&
      nowMs - attemptedMs < NOTIFY_CLAIM_MS
    ) {
      return ordersStoreJson({ ok: true, claimed: false, reason: "in-progress" });
    }

    this.sql.exec(
      "UPDATE orders SET notify_attempted_at = ? WHERE order_ref = ?",
      new Date(nowMs).toISOString(),
      orderRef
    );
    return ordersStoreJson({
      ok: true,
      claimed: true,
      order: this.getRecord(orderRef, { previewData: true, pdfData: true }),
    });
  }

  handleNotifyResult(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");
    if (!this.getRow(orderRef)) return ordersStoreError("Order not found.", 404);

    const now = new Date().toISOString();
    if (body.ok) {
      this.sql.exec(
        "UPDATE orders SET notified_at = ?, notify_attempted_at = ?, notify_error = '' WHERE order_ref = ?",
        now,
        now,
        orderRef
      );
    } else {
      this.sql.exec(
        "UPDATE orders SET notify_attempted_at = ?, notify_error = ? WHERE order_ref = ?",
        now,
        cleanLine(body.error, 300) || "Email alert failed.",
        orderRef
      );
    }
    return ordersStoreJson({ ok: true });
  }

  handleFulfilled(body) {
    const orderRef = String(body.orderRef || "").trim();
    if (!isOrderRef(orderRef)) return ordersStoreError("Invalid order reference.");

    const existing = this.getRow(orderRef);
    if (!existing) return ordersStoreError("Order not found.", 404);
    if (existing.status !== "PAID") {
      return ordersStoreError("Only paid orders can be marked as fulfilled.", 400);
    }

    this.sql.exec(
      "UPDATE orders SET fulfilled = ?, updated_at = ? WHERE order_ref = ?",
      body.fulfilled ? 1 : 0,
      new Date().toISOString(),
      orderRef
    );
    return ordersStoreJson({ ok: true, order: this.getRecord(orderRef) });
  }

  async fetch(request) {
    const url = new URL(request.url);
    let body = {};
    if (request.method === "POST") {
      try {
        body = await request.json();
      } catch {
        return ordersStoreError("Invalid JSON body.");
      }
    }

    switch (url.pathname) {
      case "/pending":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handlePending(body);
      case "/paid":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handlePaid(body);
      case "/status":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handleStatus(body);
      case "/list":
        if (request.method !== "GET") return ordersStoreError("Method not allowed.", 405);
        return this.handleList(url);
      case "/pending-list":
        if (request.method !== "GET") return ordersStoreError("Method not allowed.", 405);
        return this.handlePendingList(url);
      case "/preview":
        if (request.method !== "GET") return ordersStoreError("Method not allowed.", 405);
        return this.handlePreview(url);
      case "/claim-notify":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handleClaimNotify(body);
      case "/notify-result":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handleNotifyResult(body);
      case "/fulfilled":
        if (request.method !== "POST") return ordersStoreError("Method not allowed.", 405);
        return this.handleFulfilled(body);
      default:
        return ordersStoreError("Not found.", 404);
    }
  }
}

function privateAdminResponse(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/create-payment") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
      return createPayment({ request, env, ctx });
    }

    if (url.pathname === "/api/verify-payment") {
      if (request.method !== "GET") return json({ ok: false, error: "Method not allowed." }, 405);
      return verifyPayment({ request, env, ctx });
    }

    if (url.pathname === "/api/cashfree-webhook") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
      return cashfreeWebhook({ request, env, ctx });
    }

    if (url.pathname === "/api/admin/orders") {
      if (request.method === "GET") return privateAdminResponse(await adminOrdersGet({ request, env, ctx }));
      if (request.method === "POST") return privateAdminResponse(await adminOrdersPost({ request, env, ctx }));
      return privateAdminResponse(json({ ok: false, error: "Method not allowed." }, 405));
    }

    if (url.pathname === "/api/admin/order-preview") {
      if (request.method === "GET") return privateAdminResponse(await adminOrderPreviewGet({ request, env, ctx }));
      return privateAdminResponse(json({ ok: false, error: "Method not allowed." }, 405));
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, error: "API route not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
