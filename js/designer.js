/**
 * Neonix — Custom LED Neon Sign Designer (dark-screen preview)
 * Pure client-side preview, live INR pricing, shareable URL state & WhatsApp checkout.
 *
 * v1.6.0: per-line editor. Every text line (and the icon) is its own item with a position and a scale.
 * The whole sign (acrylic cut-out, glow, tube, outline) is drawn on ONE stage-sized canvas, at screen
 * resolution, so it is always sharp. Click/tap a line to move it, resize it from the corner handles,
 * use the alignment / spacing controls to re-stack the lines.
 */
(function () {
  const C = window.NEON_CONFIG;
  const H = window.SWNeon;
  if (!C || !H) return;

  const P = C.pricing;
  const byId = (arr, id) => arr.find((x) => x.id === id) || arr[0];
  const $ = (id) => document.getElementById(id);

  // Physical limits (edit in config.js -> pricing.limits)
  const LIM = Object.assign({ minLetterIn: 0, minSmallestLetterIn: 2.5, maxWidthIn: 96, maxHeightIn: 48 }, P.limits || {});

  // Hindi (Devanagari) support
  const hasHindi = (t) => /[\u0900-\u097F]/.test(String(t || ""));
  const REF_HINDI = "Hgjpyk|\u0915\u0940\u0902\u0915\u0942"; // adds tall and deep matras to the reference
  const refFor = (t) => (hasHindi(t) ? REF_HINDI : REF_TEXT);
  function priceChars(text) {
    let t = String(text).replace(/\s/g, "");
    if (P.hindiCount === "groups") {
      t = t
        .replace(/[\u0915-\u0939\u0958-\u095F]\u093C?\u094D\u200D?(?=[\u0915-\u0939\u0958-\u095F])/g, "") // half letters
        .replace(/[\u0900-\u0903\u093A-\u093C\u093E-\u094F\u0951-\u0957\u0962\u0963\u200C\u200D]/g, ""); // matras
    }
    return t.length;
  }

  const BASE = 100; // font size (world px) of a line at scale 1
  const ICON_H = 0.95; // icon height at scale 1, as a fraction of BASE
  const ICON_GAP = 0.18; // gap between icon and text block, fraction of BASE
  const LINE_GAP = 0.2; // clear space between lines at spacing 1.0, as a fraction of the font size
  const REF_TEXT = "Hgjpyk|"; // reference glyphs: tallest ascender / deepest descender of the font
  const DEFAULT_TEXT = "Your Text";
  const MAX_LINES = 3;
  const MAX_LINE_CHARS = 22; // max characters (incl. spaces) on one line
  const clampText = (t) => String(t).split(/\r?\n/).slice(0, MAX_LINES).map((l) => Array.from(l).slice(0, MAX_LINE_CHARS).join("")).join("\n");
  const MAX_SCALE = 8;
  const GAP_MIN = 0.4;
  const GAP_MAX = 2.4;
  const MAX_STRETCH = 1.2; // height-only stretch limit (+20%)
  const AUTO_FIT_DELAY = 750; // apply auto height stretch once typing pauses

  const state = {
    text: DEFAULT_TEXT,
    fontId: (C.fonts.find((f) => f.id === "Harmonia") || C.fonts[0]).id,
    colorId: C.colors[0].id, // default colour for all items
    itemColors: {}, // optional per-line / icon colour overrides
    iconId: "",
    sizeId: P.sizes[0].id, // Small default
    tubeId: (P.tubes.find((t) => t.id === "classic") || P.tubes[0]).id,
    backboardId: (P.backboards.find((b) => b.id === "rectangle") || P.backboards[0]).id,
    backingColorId: P.backingColors[0].id,
    addons: [], // ids of selected optional add-ons (see config.js -> pricing.addons)
    powerOn: true,
    zoom: 1,
    note: "",
    align: "center",
    gap: 1,
    layout: {}, // id -> { s, cx, cy }   (cx, cy = centre of the line's ink box, world px)
    dirty: false, // true once the customer moved/resized something by hand
    sel: null, // selected item id
    stretch: {}, // line id -> height-only stretch (1 .. MAX_STRETCH)
  };

  let pendingLay = null; // layout from a share link, applied once fonts are ready
  let queryHasExplicitLayout = false; // preserve shared/manual stretch + layout state on load
  let autoPending = false; // typing finished debounce still pending
  let autoFitTimer = null;
  const fontLoadPromises = new Map();
  const view = { scale: 1, tx: 0, ty: 0 };
  let curItems = [];
  let curPpi = 1;

  // Lightweight local history for undo/redo and browser-local saved drafts.
  const HISTORY_LIMIT = 40;
  let history = [];
  let historyIndex = -1;
  let lastGestureSnapshot = null;
  const cloneState = () => JSON.parse(JSON.stringify(state));
  const stateSnapshot = () => JSON.stringify(state);
  function updateHistoryButtons() {
    const undo = $("designer-undo"), redo = $("designer-redo");
    if (undo) undo.disabled = historyIndex <= 0;
    if (redo) redo.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  }
  function pushHistory() {
    const snap = stateSnapshot();
    if (historyIndex >= 0 && history[historyIndex] === snap) return;
    history = history.slice(0, historyIndex + 1);
    history.push(snap);
    if (history.length > HISTORY_LIMIT) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
  }
  function restoreStateSnapshot(snap) {
    cancelAutoFit();
    autoPending = false;
    const restored = JSON.parse(snap);
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, restored);
    const text = $("neon-text"), note = $("neon-note"), board = $("backboard-select");
    if (text) text.value = state.text || "";
    if (note) note.value = state.note || "";
    if (board) board.value = state.backboardId;
    renderOptionButtons();
    renderPreview();
    updateHistoryButtons();
  }
  function stepHistory(dir) {
    const next = historyIndex + dir;
    if (next < 0 || next >= history.length) return;
    historyIndex = next;
    restoreStateSnapshot(history[historyIndex]);
  }
  const AUTOSAVE_KEY = "neonix-designer-recovery-v1";
  const AUTOSAVE_DELAY = 900;
  let autosaveTimer = null;
  let autosaveReady = false;
  let lastAutosaveSnapshot = "";
  function setDesignerStatus(message) {
    const status = $("copy-status"); if (status) status.textContent = message;
  }
  function persistRecoveryDraft() {
    if (!autosaveReady) return;
    try {
      const snapshot = stateSnapshot();
      if (snapshot === lastAutosaveSnapshot) return;
      const record = { version: 1, savedAt: Date.now(), snapshot };
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(record));
      lastAutosaveSnapshot = snapshot;
    } catch (_) {
      // Private browsing, quota limits, or disabled storage must not interrupt designing.
    }
  }
  function scheduleRecoverySave() {
    if (!autosaveReady) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(persistRecoveryDraft, AUTOSAVE_DELAY);
  }
  function saveDraft() {
    try {
      const snapshot = stateSnapshot();
      localStorage.setItem("neonix-designer-draft-v1", snapshot);
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), snapshot }));
      lastAutosaveSnapshot = snapshot;
      setDesignerStatus("Design saved on this device. Automatic recovery is also enabled.");
    } catch (_) { setDesignerStatus("Could not save in this browser. Please check storage settings."); }
  }
  function loadDraft() {
    try {
      const record = JSON.parse(localStorage.getItem(AUTOSAVE_KEY) || "null");
      const raw = record && typeof record.snapshot === "string" ? record.snapshot : localStorage.getItem("neonix-designer-draft-v1");
      if (!raw) { setDesignerStatus("No saved design found on this device."); return; }
      restoreStateSnapshot(raw); pushHistory();
      lastAutosaveSnapshot = raw;
      setDesignerStatus("Saved design loaded.");
    } catch (_) { setDesignerStatus("Could not load the saved design."); }
  }
  function recoverAfterUnexpectedExit() {
    // A shared/product URL is an intentional new design and must take precedence over an old draft.
    if (location.search) return false;
    try {
      const record = JSON.parse(localStorage.getItem(AUTOSAVE_KEY) || "null");
      if (!record || record.version !== 1 || typeof record.snapshot !== "string" || !record.savedAt) return false;
      const parsed = JSON.parse(record.snapshot);
      if (!parsed || typeof parsed !== "object" || typeof parsed.text !== "string" || !parsed.fontId || !parsed.sizeId) return false;
      const age = Date.now() - Number(record.savedAt);
      if (!Number.isFinite(age) || age < 0 || age > 30 * 24 * 60 * 60 * 1000) return false;
      restoreStateSnapshot(record.snapshot);
      lastAutosaveSnapshot = record.snapshot;
      const when = new Date(record.savedAt).toLocaleString();
      setDesignerStatus(`Recovered your last unsent design (${when}). You can continue editing.`);
      return true;
    } catch (_) { return false; }
  }
  function downloadPreviewPng() {
    const canvas = $("sign-canvas");
    if (!canvas) return;
    try {
      const a = document.createElement("a");
      a.download = `neonix-${(state.text || "design").trim().replace(/[^\p{L}\p{M}\p{N}]+/gu,"-").replace(/^-|-$/g,"").slice(0,28) || "design"}-preview.png`;
      a.href = canvas.toDataURL("image/png"); a.click();
      const status = $("copy-status"); if (status) status.textContent = "Preview image downloaded.";
    } catch (_) { const status = $("copy-status"); if (status) status.textContent = "Preview download was blocked by the browser."; }
  }

  function loadFromQuery() {
    const q = new URLSearchParams(location.search);
    if (q.has("text")) state.text = clampText(q.get("text"));
    if (q.get("font") && C.fonts.some((f) => f.id === q.get("font"))) state.fontId = q.get("font");
    if (q.get("color") && C.colors.some((c) => c.id === q.get("color"))) state.colorId = q.get("color");
    try {
      const savedItemColors = JSON.parse(q.get("icol") || "{}");
      if (savedItemColors && typeof savedItemColors === "object" && !Array.isArray(savedItemColors)) {
        Object.entries(savedItemColors).forEach(([key, value]) => {
          if (/^(l[0-2]|icon)$/.test(key) && C.colors.some((c) => c.id === value)) state.itemColors[key] = value;
        });
      }
    } catch (_) {}
    if (q.has("icon") && C.icons.some((i) => i.id === q.get("icon"))) state.iconId = q.get("icon");
    if (state.iconId && iconIsMultiId(state.iconId)) delete state.itemColors.icon;
    if (q.get("size") && P.sizes.some((s) => s.id === q.get("size"))) state.sizeId = q.get("size");
    if (q.get("tube") && P.tubes.some((t) => t.id === q.get("tube"))) state.tubeId = q.get("tube");
    if (q.get("board") && P.backboards.some((b) => b.id === q.get("board"))) state.backboardId = q.get("board");
    if (q.get("bcolor") && P.backingColors.some((b) => b.id === q.get("bcolor"))) state.backingColorId = q.get("bcolor");
    // Add-ons: new links use ?addons=a,b ; old links used ?env=outdoor&mount=hanging|stand
    const wantAddons = String(q.get("addons") || "").split(",");
    if (q.get("env") === "outdoor") wantAddons.push("outdoor");
    if (["hanging", "stand"].includes(q.get("mount"))) wantAddons.push(q.get("mount"));
    wantAddons.forEach((id) => {
      const a = P.addons.find((x) => x.id === id);
      if (!a || state.addons.includes(id)) return;
      state.addons = state.addons.filter((sid) => !(a.group && P.addons.find((x) => x.id === sid)?.group === a.group));
      state.addons.push(id);
    });
    if (["left", "center", "right"].includes(q.get("align"))) state.align = q.get("align");
    const g = parseFloat(q.get("gap"));
    if (g >= GAP_MIN && g <= GAP_MAX) state.gap = g;
    let savedStretch = false;
    String(q.get("sy") || "").split(";").forEach((t) => {
      const [id, v] = t.split(",");
      const n = parseFloat(v);
      if (/^l[0-2]$/.test(id) && n > 1) {
        state.stretch[id] = Math.min(MAX_STRETCH, n);
        savedStretch = true;
      }
    });
    if (q.get("lay")) pendingLay = q.get("lay").slice(0, 400);
    queryHasExplicitLayout = savedStretch || Boolean(pendingLay);
  }

  /* ------------------------------------------------------------------------------------------
   * Text measuring + per-line items
   * ---------------------------------------------------------------------------------------- */
  const mcv = document.createElement("canvas").getContext("2d");
  const fontFam = () => `"${byId(C.fonts, state.fontId).family}", cursive`;

  // FontFaceSet.check() can report true before a CSS font face has actually loaded.
  // Check the real face statuses so we never cache fallback glyph metrics as the selected font.
  const fontFamilyKey = (family) => String(family || "").replace(/["']/g, "").trim().toLowerCase();
  function fontFacesFor(family) {
    if (!document.fonts) return [];
    const key = fontFamilyKey(family);
    const faces = [];
    document.fonts.forEach((face) => {
      if (fontFamilyKey(face.family) === key) faces.push(face);
    });
    return faces;
  }
  function fontReady(family) {
    if (!document.fonts) return true;
    const faces = fontFacesFor(family || byId(C.fonts, state.fontId).family);
    if (!faces.length) return true;
    return faces.every((face) => face.status === "loaded" || face.status === "error");
  }
  function loadFontFor(family) {
    if (!document.fonts) return Promise.resolve(true);
    const faces = fontFacesFor(family || byId(C.fonts, state.fontId).family);
    if (!faces.length) return Promise.resolve(true);
    return Promise.all(
      faces.map((face) => (face.status === "loaded" || face.status === "error" ? Promise.resolve(face) : face.load().catch(() => face)))
    ).then(() => fontReady(family));
  }
  function clearFontMetricsCache() {
    Object.keys(glyphCache).forEach((key) => delete glyphCache[key]);
    Object.keys(tubeCache).forEach((key) => delete tubeCache[key]);
    kCache.clear();
  }

  // ink box of one line (tight, from the real glyph outlines) relative to its origin (left, baseline)
  function measureLine(text, s, fam) {
    const fs = BASE * s;
    mcv.font = `${fs}px ${fam}`;
    mcv.textAlign = "left";
    const m = mcv.measureText(text);
    const asc = m.actualBoundingBoxAscent || fs * 0.7;
    const desc = m.actualBoundingBoxDescent || 0;
    const abl = m.actualBoundingBoxLeft || 0;
    const abr = m.actualBoundingBoxRight || m.width;
    return { fs, w: Math.max(1, abl + abr), h: Math.max(1, asc + desc), offX: -abl, offY: -asc };
  }

  /* Smallest letter of a line: the shortest real glyph (letters / digits, no punctuation) of the
   * typed text in the current font, in world px at scale 1. Script fonts: usually the "a", "o", "e"... */
  const glyphCache = {};
  function smallestGlyphH(text, fam) {
    let best = null;
    const loaded = !document.fonts || fontReady();
    new Set(Array.from(text)).forEach((ch) => {
      if (!/[\p{L}\p{N}]/u.test(ch)) return;
      const key = `${fam}|${ch}`;
      let h = glyphCache[key];
      if (h === undefined) {
        mcv.font = `${BASE}px ${fam}`;
        mcv.textAlign = "left";
        const m = mcv.measureText(ch);
        h = (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0);
        if (loaded) glyphCache[key] = h;
      }
      if (h > 0.5 && (best === null || h < best)) best = h;
    });
    return best;
  }
  /* ---- Height-only stretch ----------------------------------------------------------------
   * The glyphs are stretched vertically, then trimmed top and bottom so horizontal strokes keep
   * their original tube thickness (a plain stretch would make them up to 20% thicker).
   * The line height grows by exactly the chosen amount. */
  const tubeCache = {};
  // average stroke width of the font, world px at scale 1 (2 x ink area / outline length)
  function tubeWidth(fam) {
    if (tubeCache[fam]) return tubeCache[fam];
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 300;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.font = `${BASE}px ${fam}`;
    g.fillText("minoule", 100, 180);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const on = (x, y) => px[(y * c.width + x) * 4 + 3] > 127;
    let area = 0, edge = 0;
    for (let y = 1; y < c.height - 1; y++)
      for (let x = 1; x < c.width - 1; x++)
        if (on(x, y)) {
          area++;
          edge += !on(x - 1, y) + !on(x + 1, y) + !on(x, y - 1) + !on(x, y + 1);
        }
    const t = edge ? (2 * area) / (edge * (Math.PI / 4)) : BASE * 0.05;
    if (!document.fonts || fontReady()) tubeCache[fam] = t;
    return t;
  }
  // vertical scale f and total trim (world px) for a line whose unstretched height is h0
  function stretchPlan(sy, h0, s, fam) {
    const t = tubeWidth(fam) * s;
    const r = Math.min(0.5, t / h0);
    const f = (sy - r) / (1 - r);
    return { f, t, trim: t * (f - 1) };
  }

  const glyphBitmaps = new Map();
  // fill one line at origin (x, y = left, baseline), honouring its height stretch
  function fillLine(g, it, x, y) {
    if (it.sy <= 1.0001) {
      g.fillText(it.text, x, y);
      return;
    }
    const k = g.getTransform().a || 1;
    const pad = 4;
    const key = [it.text, fontFam(), it.fs, it.sy, k.toFixed(4), g.fillStyle].join("|");
    let bmp = glyphBitmaps.get(key);
    if (!bmp) {
      const W = Math.ceil(it.w * k) + 2 * pad;
      const Hh = Math.ceil(it.h * k) + 2 * pad;
      const make = () => {
        const c = document.createElement("canvas");
        c.width = W;
        c.height = Hh;
        return [c, c.getContext("2d")];
      };
      const [src, sg] = make();
      const half = it.trim / 2;
      sg.setTransform(k, 0, 0, k * it.f, pad - it.offX * k, pad - (it.offY - half) * k);
      sg.font = `${it.fs}px ${fontFam()}`;
      sg.textBaseline = "alphabetic";
      sg.fillText(it.text, 0, 0);
      const [out, og] = make();
      og.drawImage(src, 0, -half * k);
      og.globalCompositeOperation = "destination-in";
      og.drawImage(src, 0, half * k);
      og.globalCompositeOperation = "source-in";
      og.fillStyle = g.fillStyle;
      og.fillRect(0, 0, W, Hh);
      bmp = out;
      if (glyphBitmaps.size > 60) glyphBitmaps.clear();
      glyphBitmaps.set(key, bmp);
    }
    g.drawImage(bmp, x + it.offX - pad / k, y + it.offY - pad / k, bmp.width / k, bmp.height / k);
  }

  // Global/per-font manufacturing floor. Tier targets are applied separately below.
  function requiredLetterIn() {
    const f = byId(C.fonts, state.fontId);
    return Math.max(LIM.minSmallestLetterIn || 0, (f && f.minLetterIn) || 0);
  }
  function tierMinimumLetterIn(size) {
    const small = P.sizes[0];
    const ratio = small && size ? size.letterWidthIn / small.letterWidthIn : 1;
    return Math.max(requiredLetterIn() * ratio, (size && size.minLetterIn) || 0);
  }
  const smallestPx = (items) => {
    const v = items.filter((it) => it.kind === "text" && it.minG).map((it) => it.minG);
    return v.length ? Math.min(...v) : null;
  };

  function rawLines() {
    return clampText(state.text).split("\n");
  }

  function visibleLines() {
    const out = [];
    rawLines().forEach((t, i) => {
      if (t.trim()) out.push({ id: "l" + i, idx: i, text: t.trim() });
    });
    return out;
  }

  /* Auto smallest-manufacturable stage: all visible text lines get the full +20% height
   * stretch once typing pauses; the solver in minLetterFactor() then fits the whole sign. */
  function setAutoStretch() {
    const ids = new Set(visibleLines().map((l) => l.id));
    Object.keys(state.stretch).forEach((key) => {
      if (!ids.has(key)) delete state.stretch[key];
    });
    ids.forEach((id) => { state.stretch[id] = MAX_STRETCH; });
  }
  function cancelAutoFit() {
    if (autoFitTimer) {
      clearTimeout(autoFitTimer);
      autoFitTimer = null;
    }
  }
  function applyAutoFit(opts) {
    const o = opts || {};
    cancelAutoFit();
    autoPending = false;
    setAutoStretch();
    if (o.render !== false) renderPreview();
    if (o.history !== false) pushHistory();
    scheduleRecoverySave();
  }
  function scheduleAutoFit(delay) {
    cancelAutoFit();
    autoFitTimer = setTimeout(() => {
      autoFitTimer = null;
      applyAutoFit();
    }, delay == null ? AUTO_FIT_DELAY : delay);
  }

  const iconCache = {};
  const iconMultiData = (file) => (window.NEONIX_ICON_MULTI && window.NEONIX_ICON_MULTI[file]) || null;
  function iconIsMulti(icon) {
    return !!(icon && icon.file && iconMultiData(icon.file));
  }
  function iconIsMultiId(id) {
    if (!id) return false;
    return iconIsMulti(C.icons.find((i) => i.id === id));
  }
  function iconPreviewSrc(file) {
    const m = iconMultiData(file);
    return (m && m.src) || `images/logos/${file}`;
  }
  function rgbHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }
  function hexRgb(hex) {
    const n = parseInt(String(hex).replace("#", ""), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  // Split a composite icon into one canvas per flat colour.  The composite keeps
  // each tube as an exact RGB value, so the glow pass can give every colour its
  // own shadow and the factory export can emit one NEON layer per colour.
  function extractIconLayers(img, palette) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return [];
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    let px;
    try { px = g.getImageData(0, 0, w, h).data; } catch (_) { return []; }
    const paletteRgb = (palette || []).map((c) => Object.assign(hexRgb(c), { hex: c }));
    const groups = new Map();
    const nearest = (r, gg, b) => {
      let best = paletteRgb[0];
      let bestD = Infinity;
      paletteRgb.forEach((c) => {
        const d = (r - c.r) ** 2 + (gg - c.g) ** 2 + (b - c.b) ** 2;
        if (d < bestD) { bestD = d; best = c; }
      });
      return best;
    };
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3];
      if (!a) continue;
      const r = px[i], gg = px[i + 1], b = px[i + 2];
      const target = paletteRgb.length ? nearest(r, gg, b) : { r, g: gg, b, hex: rgbHex(r, gg, b) };
      const key = (target.r << 16) | (target.g << 8) | target.b;
      let group = groups.get(key);
      if (!group) {
        group = { r: target.r, g: target.g, b: target.b, hex: target.hex, count: 0, data: new Uint8ClampedArray(px.length) };
        groups.set(key, group);
      }
      group.count++;
      group.data[i] = group.r;
      group.data[i + 1] = group.g;
      group.data[i + 2] = group.b;
      group.data[i + 3] = a;
    }
    const layers = [];
    groups.forEach((group) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cg = c.getContext("2d");
      const id = cg.createImageData(w, h);
      id.data.set(group.data);
      cg.putImageData(id, 0, 0);
      layers.push({ img: c, color: group.hex, rgb: { r: group.r, g: group.g, b: group.b }, count: group.count });
    });
    layers.sort((a, b) => b.count - a.count);
    return layers;
  }
  function trimIconCanvas(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    g.drawImage(img, 0, 0);
    let data;
    try {
      data = g.getImageData(0, 0, w, h).data;
    } catch (_) {
      return img;
    }
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[row + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return img;
    const pad = 6;
    const x0 = Math.max(0, minX - pad);
    const y0 = Math.max(0, minY - pad);
    const cw = Math.min(w - x0, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - y0, maxY - minY + 1 + pad * 2);
    if (cw >= w - 4 && ch >= h - 4) return img;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    out.getContext("2d").drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
    out.naturalWidth = cw;
    out.naturalHeight = ch;
    out.src = img.src;
    return out;
  }

  function getIcon(icon) {
    if (!icon || !icon.file) return null;
    let c = iconCache[icon.file];
    if (!c) {
      const multi = iconMultiData(icon.file);
      c = { img: new Image(), ready: false, multi: !!multi, layers: [] };
      c.img.onload = () => {
        c.img = trimIconCanvas(c.img);
        if (multi) c.layers = extractIconLayers(c.img, multi.colors || []);
        c.ready = true;
        renderPreview();
        if (state.sel === "icon") renderColorControls();
      };
      c.img.onerror = () => {
        c.ready = true;
        renderPreview();
      };
      c.img.src = (multi && multi.src) || (window.NEONIX_ICON_DATA && window.NEONIX_ICON_DATA[icon.file]) || `images/logos/${icon.file}`;
      iconCache[icon.file] = c;
    }
    return c.ready ? c : null;
  }

  /* ---- Smallest manufacturable icon -------------------------------------------------------
   * js/icon-limits.js holds the tightest gap, curve and piece of each artwork (source px);
   * pricing.iconMake holds the workshop rules. The result scales the whole artwork. */
  function iconMinSize(icon) {
    const v = icon && window.NEONIX_ICON_LIMITS && window.NEONIX_ICON_LIMITS[icon.file];
    const M = P.iconMake;
    if (!v || !M) return null;
    const tube = byId(P.tubes, state.tubeId).mm;
    const mmPerPx = Math.max(
      v.gap ? (tube + M.gapMm) / v.gap : 0,
      v.radius ? M.bendRadiusMm[tube] / v.radius : 0,
      v.piece ? M.cutMm / v.piece : 0,
      (M.minArtIn * 25.4) / v.artH
    );
    const inches = (px) => (px * mmPerPx) / 25.4;
    return { boxH: inches(v.imgH), artW: inches(v.artW), artH: inches(v.artH) };
  }
  // smallest icon scale at the selected size tier (0 = no limit known)
  function iconMinScale() {
    const min = iconMinSize(state.iconId ? byId(C.icons, state.iconId) : null);
    if (!min) return 0;
    const size = byId(P.sizes, state.sizeId);
    const base = calcPpi(size);
    const ppi = base && (visibleLines().length ? base * minLetterFactor(size) : base);
    return ppi ? (min.boxH * ppi) / (BASE * ICON_H) : 0;
  }

  // measured items (no positions yet)
  function measureItems(textOnly) {
    const fam = fontFam();
    const items = [];
    let lines = visibleLines();
    const icon = state.iconId ? byId(C.icons, state.iconId) : null;
    if (!lines.length && !(icon && icon.file)) lines = [{ id: "l0", idx: 0, text: DEFAULT_TEXT }];
    lines.forEach((l) => {
      const s = (state.layout[l.id] && state.layout[l.id].s) || 1;
      const ref = measureLine(refFor(l.text), s, fam);
      const sy = state.stretch[l.id] || 1;
      const m = measureLine(l.text, s, fam);
      let minG = (smallestGlyphH(l.text, fam) || 0) * s || null;
      let plan = { f: 1, trim: 0 };
      if (sy > 1) {
        plan = stretchPlan(sy, m.h, s, fam);
        if (minG) minG = minG * plan.f - plan.trim; // real height of the smallest letter after stretching
        m.h *= sy;
        m.offY *= sy;
      }
      items.push({
        id: l.id,
        kind: "text",
        sy,
        f: plan.f,
        trim: plan.trim,
        label: `Line ${l.idx + 1}`,
        text: l.text,
        s,
        refAsc: -ref.offY * sy,
        refDesc: (ref.h + ref.offY) * sy,
        minG,
        ...m,
      });
    });
    if (!textOnly && icon && icon.file) {
      const c = getIcon(icon);
      if (c) {
        // reqS = what the customer asked for; s = what can actually be made
        const reqS = (state.layout.icon && state.layout.icon.s) || 1;
        const s = Math.max(reqS, iconMinScale());
        const h = BASE * ICON_H * s;
        const w = h * ((c.img.naturalWidth || 1) / (c.img.naturalHeight || 1));
        items.push({ id: "icon", kind: "icon", label: "Icon", s, reqS, img: c.img, multi: c.multi, layers: c.layers || [], fs: h, w, h, offX: 0, offY: 0 });
      }
    }
    return items;
  }

  const itemBox = (it) => ({ x: it.cx - it.w / 2, y: it.cy - it.h / 2, w: it.w, h: it.h });
  function unionBox(items) {
    if (!items.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    items.forEach((it) => {
      const b = itemBox(it);
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w);
      y1 = Math.max(y1, b.y + b.h);
    });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // default stacking of the lines: alignment + spacing. Returns { id: {cx, cy} }
  function autoPositions(items) {
    const texts = items.filter((i) => i.kind === "text");
    const W = Math.max(0, ...texts.map((t) => t.w));
    const pos = {};
    let baseline = 0;
    let prev = null;
    texts.forEach((t) => {
      if (prev) baseline += state.gap * (prev.refDesc + t.refAsc + LINE_GAP * 0.5 * (prev.fs + t.fs));
      const cy = baseline + t.offY + t.h / 2;
      const cx = state.align === "left" ? t.w / 2 : state.align === "right" ? W - t.w / 2 : W / 2;
      pos[t.id] = { cx, cy };
      prev = t;
    });
    const icon = items.find((i) => i.kind === "icon");
    if (icon) {
      let left = 0, top = 0, bottom = 0;
      if (texts.length) {
        left = Math.min(...texts.map((t) => pos[t.id].cx - t.w / 2));
        top = Math.min(...texts.map((t) => pos[t.id].cy - t.h / 2));
        bottom = Math.max(...texts.map((t) => pos[t.id].cy + t.h / 2));
      } else {
        top = -icon.h / 2;
        bottom = icon.h / 2;
      }
      pos.icon = { cx: left - (texts.length ? ICON_GAP * BASE : 0) - icon.w / 2, cy: (top + bottom) / 2 };
    }
    return pos;
  }

  // Items that have no position yet (a new line / the icon was added after the customer edited by hand)
  function placeMissing(items) {
    const L = state.layout;
    const have = items.filter((it) => L[it.id] && L[it.id].cx != null);
    const missing = items.filter((it) => !(L[it.id] && L[it.id].cx != null));
    if (!missing.length) return;
    if (!have.length) {
      const pos = autoPositions(items);
      items.forEach((it) => (L[it.id] = { s: it.reqS ?? it.s, cx: pos[it.id].cx, cy: pos[it.id].cy }));
      return;
    }
    have.forEach((it) => {
      it.cx = L[it.id].cx;
      it.cy = L[it.id].cy;
    });
    let box = unionBox(have);
    missing.forEach((it) => {
      let cx, cy;
      if (it.kind === "icon") {
        cx = box.x - ICON_GAP * BASE - it.w / 2;
        cy = box.y + box.h / 2;
      } else {
        cy = box.y + box.h + 0.12 * BASE * it.s * state.gap + it.h / 2;
        cx = state.align === "left" ? box.x + it.w / 2 : state.align === "right" ? box.x + box.w - it.w / 2 : box.x + box.w / 2;
      }
      L[it.id] = { s: it.reqS ?? it.s, cx, cy };
      it.cx = cx;
      it.cy = cy;
      box = unionBox([...have, ...missing.filter((m) => m.cx != null)]);
    });
  }

  function applyPendingLayout() {
    if (!pendingLay) return;
    const font = byId(C.fonts, state.fontId);
    if (document.fonts && !fontReady(font.family)) return; // wait for the font
    const tokens = pendingLay
      .split(";")
      .map((t) => t.split(","))
      .filter((p) => p.length === 4 && /^(l[0-2]|icon)$/.test(p[0]));
    pendingLay = null;
    if (!tokens.length) return;
    state.layout = {};
    tokens.forEach(([id, s]) => {
      const sv = parseFloat(s);
      if (sv > 0.05 && sv <= MAX_SCALE + 0.001) state.layout[id] = { s: sv };
    });
    const items = measureItems();
    const pos = autoPositions(items);
    items.forEach((it) => {
      const tk = tokens.find((p) => p[0] === it.id);
      const dx = tk ? parseFloat(tk[2]) || 0 : 0;
      const dy = tk ? parseFloat(tk[3]) || 0 : 0;
      state.layout[it.id] = { s: it.reqS ?? it.s, cx: pos[it.id].cx + dx * BASE, cy: pos[it.id].cy + dy * BASE };
    });
    state.dirty = true;
  }

  // measured items WITH positions (auto-stacked until the customer edits by hand)
  function layoutItems() {
    applyPendingLayout();
    const items = measureItems();
    const L = state.layout;
    if (!state.dirty) {
      const pos = autoPositions(items);
      items.forEach((it) => (L[it.id] = { s: it.reqS ?? it.s, cx: pos[it.id].cx, cy: pos[it.id].cy }));
    } else {
      placeMissing(items);
    }
    items.forEach((it) => {
      it.cx = L[it.id].cx;
      it.cy = L[it.id].cy;
      L[it.id].s = it.reqS ?? it.s;
    });
    const n = rawLines().length;
    Object.keys(state.stretch).forEach((k) => {
      if (+k.slice(1) >= n) delete state.stretch[k];
    });
    Object.keys(L).forEach((k) => {
      if ((/^l\d$/.test(k) && +k.slice(1) >= n) || (k === "icon" && !state.iconId)) delete L[k];
    });
    if (state.sel && !items.some((it) => it.id === state.sel)) state.sel = null;
    return items;
  }

  /* ------------------------------------------------------------------------------------------
   * Physical size (inches). The size preset fixes how wide the default layout is
   * (characters x letterWidthIn, as before); everything else follows from the drawn shape.
   * ---------------------------------------------------------------------------------------- */
  function calcPpi(size) {
    const fam = fontFam();
    const lines = visibleLines();
    // Icon-only sign (no words): size the icon so it is about one size-height tall.
    if (!lines.length) return state.iconId ? (BASE * ICON_H) / (size.heightIn * (size.id === "large" ? 1.2 : size.id === "medium" ? 1.1 : 1)) : null;
    const w0 = Math.max(...lines.map((l) => measureLine(l.text, 1, fam).w));
    const chars = Math.max(...lines.map((l) => l.text.length), 1);
    return w0 / (chars * size.letterWidthIn);
  }

  function dimsFromBox(box, ppi, items) {
    if (!box || !ppi) return { widthIn: 0, heightIn: 0, widthCm: 0, heightCm: 0 };
    const a = acrylicSizeIn(box, ppi, items || curItems);
    const widthIn = Math.max(1, Math.round(a.widthIn));
    const heightIn = Math.max(1, Math.round(a.heightIn));
    return { widthIn, heightIn, widthCm: Math.round(widthIn * 2.54), heightCm: Math.round(heightIn * 2.54) };
  }

  // size shown on each preset card: default layout of the current text
  function presetDims(size, hasIcon) {
    const lines = visibleLines();
    const ppi = calcPpi(size);
    if (!lines.length || !ppi) {
      const extra = state.backboardId === "cut" ? 0 : 1;
      const widthIn = 10 + extra;
      const heightIn = size.heightIn + extra;
      return { widthIn, heightIn, widthCm: Math.round(widthIn * 2.54), heightCm: Math.round(heightIn * 2.54) };
    }
    const fam = fontFam();
    const its = lines.map((l) => {
      const ref = measureLine(refFor(l.text), 1, fam);
      return { id: l.id, kind: "text", s: 1, refAsc: -ref.offY, refDesc: ref.h + ref.offY, ...measureLine(l.text, 1, fam) };
    });
    const pos = autoPositions(its);
    its.forEach((i) => {
      i.cx = pos[i.id].cx;
      i.cy = pos[i.id].cy;
    });
    const u = unionBox(its);
    const chars = Math.max(...lines.map((l) => l.text.length), 1);
    const extra = state.backboardId === "cut" ? 0 : 1; // 0.5" clear acrylic margin each side
    const widthIn = Math.max(10, Math.round(chars * size.letterWidthIn + (hasIcon ? iconWidthFor(state.iconId) : 0))) + extra;
    const heightIn = Math.max(1, Math.round(u.h / ppi)) + extra;
    return { widthIn, heightIn, widthCm: Math.round(widthIn * 2.54), heightCm: Math.round(heightIn * 2.54) };
  }

  function withinLimits(items, ppi) {
    const u = unionBox(items);
    if (!u || !ppi) return true;
    // The limit is the acrylic sheet (8 ft x 4 ft), so measure the finished panel, not just the neon.
    const a = acrylicSizeIn(u, ppi, items);
    return a.widthIn <= LIM.maxWidthIn + 0.001 && a.heightIn <= LIM.maxHeightIn + 0.001;
  }

  /* Auto-fit to the 8 ft x 4 ft acrylic sheet. When an edit would exceed the limit:
   * 1. Keep the chosen tier if only line spacing / the +20% height stretch pushed it over.
   * 2. Otherwise fall back to the minimum Small tier automatically and scale the layout
   *    down just enough to fit, never crossing the live minimum-letter floor enforced by effPpi. */
  function cloneLayoutMap(layout) {
    const out = {};
    Object.keys(layout || {}).forEach((key) => { out[key] = { ...layout[key] }; });
    return out;
  }
  function captureFitSnapshot() {
    return {
      sizeId: state.sizeId,
      gap: state.gap,
      stretch: { ...state.stretch },
      layout: cloneLayoutMap(state.layout),
      dirty: state.dirty,
    };
  }
  function restoreFitSnapshot(snap) {
    state.sizeId = snap.sizeId;
    state.gap = snap.gap;
    state.stretch = { ...snap.stretch };
    state.layout = cloneLayoutMap(snap.layout);
    state.dirty = snap.dirty;
  }
  function panelFitsCurrent() {
    const items = layoutItems();
    const ppi = effPpi(byId(P.sizes, state.sizeId));
    return !items.length || !ppi || withinLimits(items, ppi);
  }
  function scaleFitCandidate(snap, factor, pivot) {
    restoreFitSnapshot(snap);
    Object.keys(state.layout).forEach((key) => {
      const rec = state.layout[key];
      rec.s = Math.max(0.05, (rec.s ?? 1) * factor);
      if (rec.cx != null && rec.cy != null) {
        rec.cx = pivot.cx + (rec.cx - pivot.cx) * factor;
        rec.cy = pivot.cy + (rec.cy - pivot.cy) * factor;
      }
    });
  }
  function tryScaleFit(snap, pivot) {
    restoreFitSnapshot(snap);
    if (panelFitsCurrent()) return true;
    const MIN_FACTOR = 0.05;
    scaleFitCandidate(snap, MIN_FACTOR, pivot);
    if (!panelFitsCurrent()) return false;
    let lo = MIN_FACTOR;
    let hi = 1;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      scaleFitCandidate(snap, mid, pivot);
      if (panelFitsCurrent()) lo = mid;
      else hi = mid;
    }
    scaleFitCandidate(snap, lo, pivot);
    if (!panelFitsCurrent()) {
      scaleFitCandidate(snap, Math.max(MIN_FACTOR, lo * 0.995), pivot);
      if (!panelFitsCurrent()) return false;
    }
    return true;
  }
  function relaxFitCandidate(snap, factor) {
    restoreFitSnapshot(snap);
    Object.keys(state.stretch).forEach((key) => {
      const v = state.stretch[key];
      if (v > 1.0001) state.stretch[key] = 1 + (v - 1) * factor;
    });
    if (!snap.dirty && state.gap > GAP_MIN + 0.0001) {
      state.gap = GAP_MIN + (snap.gap - GAP_MIN) * factor;
    }
  }
  function tryRelaxFit(snap) {
    restoreFitSnapshot(snap);
    if (panelFitsCurrent()) return true;
    const canStretch = Object.values(snap.stretch).some((v) => v > 1.0001);
    const canGap = !snap.dirty && snap.gap > GAP_MIN + 0.0001;
    if (!canStretch && !canGap) return false;
    relaxFitCandidate(snap, 0);
    if (!panelFitsCurrent()) return false;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      relaxFitCandidate(snap, mid);
      if (panelFitsCurrent()) lo = mid;
      else hi = mid;
    }
    relaxFitCandidate(snap, lo);
    if (!panelFitsCurrent()) {
      relaxFitCandidate(snap, Math.max(0, lo * 0.98));
      if (!panelFitsCurrent()) return false;
    }
    return true;
  }
  function fitToMaxLimit() {
    const initialItems = layoutItems();
    const initialPpi = effPpi(byId(P.sizes, state.sizeId));
    if (!initialItems.length || !initialPpi || withinLimits(initialItems, initialPpi)) return false;

    const snap = captureFitSnapshot();
    const box = unionBox(initialItems);
    const pivot = box ? { cx: box.x + box.w / 2, cy: box.y + box.h / 2 } : { cx: 0, cy: 0 };

    // Keep the chosen tier when only spacing / +20% height stretch pushed it over the limit.
    if (tryRelaxFit(snap)) return true;

    // Otherwise automatically fall back to Small and fit the layout within the sheet.
    const small = P.sizes[0];
    const smallSnap = { ...snap, sizeId: small.id, layout: cloneLayoutMap(snap.layout) };
    restoreFitSnapshot(smallSnap);
    if (panelFitsCurrent()) return true;
    if (tryRelaxFit(smallSnap)) return true;
    if (tryScaleFit(smallSnap, pivot)) return true;

    // Combined last resort: remove optional spacing/stretch, then scale the remaining layout.
    const relaxedSnap = {
      ...smallSnap,
      gap: GAP_MIN,
      stretch: {},
      layout: cloneLayoutMap(smallSnap.layout),
    };
    restoreFitSnapshot(relaxedSnap);
    if (panelFitsCurrent()) return true;
    if (tryScaleFit(relaxedSnap, pivot)) return true;

    // Guaranteed small default if an extreme imported share state still exceeds the sheet.
    restoreFitSnapshot({ sizeId: small.id, gap: GAP_MIN, stretch: {}, layout: {}, dirty: false });
    layoutItems();
    return true;
  }

  /* Live smallest-letter rule. Each tier has its own physical target (2.5 / 3.3 / 4.2 in).
   * The effective PPI is chosen so the smallest glyph after height stretch equals that target:
   * a lower PPI grows the whole sign, a higher PPI shrinks it to the smallest manufacturable size. */
  const kCache = new Map();
  function minLetterFactor(size) {
    const tier = size || P.sizes[0];
    const req = tierMinimumLetterIn(tier);
    const loaded = !document.fonts || fontReady();
    const linesKey = visibleLines()
      .map((l) => `${(state.stretch[l.id] || 1).toFixed(4)}@${((state.layout[l.id] && state.layout[l.id].s) || 1).toFixed(4)}`)
      .join(",");
    const key = `${state.text}|${state.fontId}|${tier.id}|${req}|${loaded}|${linesKey}`;
    if (kCache.has(key)) return kCache.get(key);
    let k = 1;
    const units = measureItems(true).filter((it) => it.kind === "text" && it.minG).map((it) => it.minG / it.s);
    const ppi = calcPpi(tier);
    if (loaded && req && units.length && ppi) {
      const target = Math.min(...units) / (req * ppi);
      if (Number.isFinite(target) && target > 0) k = target;
    }
    kCache.set(key, k);
    if (kCache.size > 100) kCache.clear();
    return k;
  }
  // Pixels per inch after the font/text-specific physical minimum is enforced.
  function effPpi(size) {
    const p = calcPpi(size);
    return p ? p * minLetterFactor(size) : p;
  }

  // Joined boards (2-3 food items on one sign): width and price follow the number of items
  function iconWidthFor(id) {
    const ic = byId(C.icons, id);
    return (ic && ic.widthIn) || P.iconWidthIn;
  }
  function iconItemsFor(id) {
    const ic = byId(C.icons, id);
    return (ic && ic.items) || 1;
  }

  function calcMetrics() {
    const lines = rawLines();
    const cleanedChars = priceChars(lines.join(""));
    const size = byId(P.sizes, state.sizeId);
    const board = byId(P.backboards, state.backboardId);
    const bColor = byId(P.backingColors, state.backingColorId);
    const hasIcon = Boolean(state.iconId);
    // Character-based price (area price is added by applyAreaPricing once dimensions are known)
    const charPrice = size.basePrice + cleanedChars * size.perChar;
    const empty = cleanedChars === 0 && !hasIcon;
    const price = 0;
    const addons = [];

    const m = { size, board, bColor, addons, price, lines, hasIcon, charPrice, areaPrice: 0, sqFt: 0, method: "character", empty, cleanedChars };
    return applyAreaPricing(m, null);
  }

  /* Live total for a given size tier at the given dimensions (same rules as the Est. price). */
  function totalForSize(size, dims) {
    const chars = priceChars(rawLines().join(""));
    const hasIcon = Boolean(state.iconId);
    if (chars === 0 && !hasIcon) return 0;
    const board = byId(P.backboards, state.backboardId);
    const bColor = byId(P.backingColors, state.backingColorId);
    const m = { size, board, bColor, hasIcon, empty: false, charPrice: size.basePrice + chars * size.perChar };
    applyAreaPricing(m, dims);
    return m.price;
  }

  /* Hybrid pricing: sign price = max(character price, billable area price).
   * Billable area = width x height, each rounded UP to the next 0.5 ft (min 1 ft), x sqFtRate, from the live preview dimensions.
   * Rounded dimensions / sq ft are INTERNAL (billing) only and are never shown to customers.
   * Outdoor % applies to the selected sign price; icon and board/colour extras are added flat. */
  function applyAreaPricing(m, dims) {
    const rate = P.sqFtRate || 0;
    let sqFt = 0;
    if (dims && dims.widthIn > 0 && dims.heightIn > 0) {
      // Round each side UP to the next half foot (minimum 1 ft): 1, 1.5, 2, 2.5 ...
      const halfFt = (inches) => Math.max(1, Math.ceil((inches / 12) * 2 - 1e-9) / 2);
      sqFt = halfFt(dims.widthIn) * halfFt(dims.heightIn);
    }
    m.sqFt = sqFt;
    m.areaPrice = Math.round(sqFt * rate);
    m.method = m.areaPrice > m.charPrice ? "area" : "character";
    const signPrice = Math.max(m.charPrice, m.areaPrice);
    const flat = (m.hasIcon ? P.iconPrice * iconItemsFor(state.iconId) : 0) + m.board.extraPrice + m.bColor.extraPrice;
    m.addons = P.addons
      .filter((a) => state.addons.includes(a.id))
      .map((a) => ({ ...a, amount: a.percent ? Math.round((signPrice * a.percent) / 100) : a.extraPrice }));
    const addonsTotal = m.addons.reduce((t, a) => t + a.amount, 0);
    m.price = m.empty ? 0 : signPrice + flat + addonsTotal;
    return m;
  }

  /* ------------------------------------------------------------------------------------------
   * Share link layout (deltas from the automatic layout, in BASE units)
   * ---------------------------------------------------------------------------------------- */
  function serializeLayout() {
    if (!state.dirty) return "";
    const items = measureItems();
    const pos = autoPositions(items);
    return items
      .filter((it) => state.layout[it.id] && state.layout[it.id].cx != null)
      .map((it) => {
        const r = state.layout[it.id];
        return [it.id, (it.reqS ?? it.s).toFixed(3), ((r.cx - pos[it.id].cx) / BASE).toFixed(3), ((r.cy - pos[it.id].cy) / BASE).toFixed(3)].join(",");
      })
      .join(";");
  }

  function shareUrl() {
    const q = new URLSearchParams({
      text: state.text,
      font: state.fontId,
      color: state.colorId,
      icon: state.iconId,
      size: state.sizeId,
      tube: state.tubeId,
      board: state.backboardId,
    });
    if (state.addons.length) q.set("addons", state.addons.join(","));
    if (Object.keys(state.itemColors).length) q.set("icol", JSON.stringify(state.itemColors));
    if (state.align !== "center") q.set("align", state.align);
    if (Math.abs(state.gap - 1) > 0.001) q.set("gap", state.gap.toFixed(2));
    const sy = Object.entries(state.stretch).filter(([, v]) => v > 1).map(([id, v]) => `${id},${v.toFixed(2)}`).join(";");
    if (sy) q.set("sy", sy);
    const lay = serializeLayout();
    if (lay) q.set("lay", lay);
    const base = C.domain ? `${C.domain}/custom-neon-sign.html` : `${location.origin}${location.pathname}`;
    return `${base}?${q.toString()}`;
  }

  /* ------------------------------------------------------------------------------------------
   * View: world -> screen (scale + translate), fitted to the stage
   * ---------------------------------------------------------------------------------------- */
  // Preview-only: how much (world px, per side) to erode the white tube core so it matches a real
  // LED tube. Fraction of font size, per font; fonts not listed use the default. 0 = off.
  const TUBE_THIN_DEFAULT = 0.0012;
  const TUBE_THIN_BY_FONT = { Harmonia: 0.0017 };
  const tubeCanvases = {};
  const tubeThinFor = (items) => {
    const t = items.filter((it) => it.kind === "text");
    if (!t.length) return 0;
    const tube = byId(P.tubes, state.tubeId);
    const f = (TUBE_THIN_BY_FONT[state.fontId] ?? TUBE_THIN_DEFAULT) * (tube.thin ?? 1);
    return (t.reduce((a, it) => a + it.fs, 0) / t.length) * f;
  };
  const cutoutTune = (window.cutoutTune = {
    strokeRatio: 0.085, // gap between tube and outline (fraction of font size)
    rimPx: 1, // outline thickness in on-screen pixels (stays crisp at any zoom)
    rimAlpha: 0.95,
    bodyAlpha: 0.06,
  });

  const strokeOf = (it) => Math.max(2, BASE * it.s * cutoutTune.strokeRatio);

  // area the sign occupies (incl. outline or backing), in world px
  function visualBounds(items) {
    const u = unionBox(items);
    if (!u) return null;
    if (state.backboardId === "cut") {
      const p = Math.max(...items.map(strokeOf)) + 2;
      return { x: u.x - p, y: u.y - p, w: u.w + 2 * p, h: u.h + 2 * p };
    }
    // Rectangle acrylic: keep a true 0.5 inch clear margin beyond the outside
    // of the neon artwork on all four sides. curPpi converts physical inches to
    // the designer's world-pixel units; include half the artwork stroke so the
    // clearance is measured from the tube's outside edge, not its text bounds.
    const tubeOutset = Math.max(...items.map((it) => strokeOf(it) / 2));
    const clearMargin = (curPpi || 1) * 0.5;
    const m = clearMargin + tubeOutset + 2;
    return { x: u.x - m, y: u.y - m, w: u.w + 2 * m, h: u.h + 2 * m };
  }

  // Physical size of the acrylic panel (what the customer receives), in inches, for an artwork box
  // measured at `ppi`. Rectangle = artwork + 0.5" clear margin on every side; Cut to Shape = the
  // bounding rectangle of the cut outline.
  function acrylicSizeIn(box, ppi, items) {
    if (!box || !ppi) return { widthIn: 0, heightIn: 0 };
    const list = items && items.length ? items : [];
    const strokeMax = list.length ? Math.max(...list.map(strokeOf)) : 0;
    const m = state.backboardId === "cut" ? strokeMax + 2 : ppi * 0.5 + strokeMax / 2 + 2;
    return { widthIn: (box.w + 2 * m) / ppi, heightIn: (box.h + 2 * m) / ppi };
  }

  function stageSafe() {
    const stage = $("preview-stage");
    const mobile = window.innerWidth <= 960;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    // Leave room for the width/height dimension labels around the sign.
    const side = mobile ? 62 : 84;
    const top = mobile ? 50 : 50;
    const bottom = mobile ? 46 : 58;
    return { sw, sh, side, top, bottom, availW: Math.max(120, sw - 2 * side), availH: Math.max(90, sh - top - bottom) };
  }

  function fitView(items) {
    const s = stageSafe();
    const vb = visualBounds(items);
    if (!vb || !s.sw || !s.sh) {
      view.scale = 1;
      view.tx = s.sw / 2;
      view.ty = s.sh / 2;
      return;
    }
    const fit = Math.min(s.availW / vb.w, s.availH / vb.h, 3.2);
    view.scale = Math.max(0.05, fit * (state.zoom || 1));
    view.tx = s.side + (s.availW - vb.w * view.scale) / 2 - vb.x * view.scale;
    view.ty = s.top + (s.availH - vb.h * view.scale) / 2 - vb.y * view.scale;
  }

  function overflowsStage(items) {
    const vb = visualBounds(items);
    if (!vb) return false;
    const s = stageSafe();
    const x0 = view.tx + vb.x * view.scale;
    const y0 = view.ty + vb.y * view.scale;
    return x0 < 2 || y0 < 2 || x0 + vb.w * view.scale > s.sw - 2 || y0 + vb.h * view.scale > s.sh - 2;
  }

  function colorForItem(it, fallback) {
    return byId(C.colors, state.itemColors[it.id] || state.colorId) || fallback;
  }

  /* ------------------------------------------------------------------------------------------
   * Canvas drawing: acrylic body, neon glow + tube, sharp outline — one canvas, one coordinate system
   * ---------------------------------------------------------------------------------------- */
  const bodyCv = document.createElement("canvas");
  const rimCv = document.createElement("canvas");
  const silCache = {};

  function silhouette(it, color) {
    const key = `${it.img.src}|${color}`;
    if (silCache[key]) return silCache[key];
    const c = document.createElement("canvas");
    c.width = it.img.naturalWidth || 64;
    c.height = it.img.naturalHeight || 64;
    const g = c.getContext("2d");
    g.drawImage(it.img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    silCache[key] = c;
    return c;
  }

  function dilateIcon(g, it, color, r) {
    const sil = silhouette(it, color);
    const x = it.cx - it.w / 2;
    const y = it.cy - it.h / 2;
    [r, r * 0.5].forEach((rad) => {
      for (let a = 0; a < 16; a++) {
        const ang = (a * Math.PI) / 8;
        g.drawImage(sil, x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, it.w, it.h);
      }
    });
    g.drawImage(sil, x, y, it.w, it.h);
  }

  function paintTextSetup(g, it) {
    g.font = `${it.fs}px ${fontFam()}`;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.lineJoin = "round";
    g.lineCap = "round";
  }

  // acrylic body of every item (text stroked + filled, icons dilated); extra = additional total width
  function paintBody(g, items, color, extra) {
    items.forEach((it) => {
      const sk = strokeOf(it);
      if (it.kind === "text" && it.sy > 1.0001) {
        // grow the stretched glyphs evenly all round (a scaled stroke would be uneven)
        paintTextSetup(g, it);
        g.fillStyle = color;
        const x = it.cx - it.w / 2 - it.offX;
        const y = it.cy - it.h / 2 - it.offY;
        const r = (sk + extra) / 2;
        [r, r * 0.66, r * 0.33].forEach((rad) => {
          for (let a = 0; a < 24; a++) fillLine(g, it, x + Math.cos((a * Math.PI) / 12) * rad, y + Math.sin((a * Math.PI) / 12) * rad);
        });
        fillLine(g, it, x, y);
      } else if (it.kind === "text") {
        paintTextSetup(g, it);
        g.fillStyle = g.strokeStyle = color;
        g.lineWidth = sk + extra;
        const x = it.cx - it.w / 2 - it.offX;
        const y = it.cy - it.h / 2 - it.offY;
        g.strokeText(it.text, x, y);
        g.fillText(it.text, x, y);
      } else {
        dilateIcon(g, it, color, sk / 2 + extra / 2);
      }
    });
  }

  /* Cut-to-shape: ONE smooth outer outline around all lines / words / icon (like a real CNC cut file).
   * Gaps between parts are closed with a rounded "closing" (grow by D, shrink by D), and every inner
   * hole (inside letters, hearts, rings) is filled, so only the outside edge is cut. The same outline
   * is used for the screen drawing and for the SVG / PDF / DXF export. */
  function edtSq(on, W, H) {
    // exact squared distance from every pixel to the nearest pixel where on[] = 1 (Felzenszwalb)
    const INF = 1e15;
    const d = new Float64Array(W * H);
    for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : INF;
    const n = Math.max(W, H);
    const f = new Float64Array(n);
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    const o = new Float64Array(n);
    const run = (len) => {
      let k = 0;
      v[0] = 0;
      z[0] = -INF;
      z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s;
        for (;;) {
          const p = v[k];
          s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
          if (s <= z[k]) k--;
          else break;
        }
        k++;
        v[k] = q;
        z[k] = s;
        z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) {
        while (z[k + 1] < q) k++;
        const p = v[k];
        o[q] = (q - p) * (q - p) + f[p];
      }
    };
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) f[y] = d[y * W + x];
      run(H);
      for (let y = 0; y < H; y++) d[y * W + x] = o[y];
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) f[x] = d[y * W + x];
      run(W);
      for (let x = 0; x < W; x++) d[y * W + x] = o[x];
    }
    return d;
  }

  function itemsKey(items) {
    return (
      items
        .map((it) => [it.id, it.kind, it.text || "", it.fs || 0, Math.round(it.cx), Math.round(it.cy), Math.round(it.w), Math.round(it.h), it.s, it.sy].join(":"))
        .join("|") + `|${state.fontId}|${state.iconId}`
    );
  }

  function bodyAlpha(items, vb, R, pad, MW, MH) {
    const cv = document.createElement("canvas");
    cv.width = MW;
    cv.height = MH;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.setTransform(R, 0, 0, R, pad - vb.x * R, pad - vb.y * R);
    paintBody(g, items, "#000", 0);
    const px = g.getImageData(0, 0, MW, MH).data;
    const a = new Uint8Array(MW * MH);
    for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3];
    return a;
  }

  // smallest grow radius (world px) that makes the parts one piece, with a margin so the joins are wide
  let radiusCache = { key: "", D: 0 };
  function closeRadius(items, vb) {
    const key = itemsKey(items);
    if (radiusCache.key === key) return radiusCache.D;
    const minD = Math.max(...items.map(strokeOf)) * 1.5;
    let D = minD;
    try {
      const R = 260 / Math.max(vb.w, vb.h);
      const rcap = 0.3 * Math.min(vb.w, vb.h);
      const pad = Math.ceil(rcap * R) + 3;
      const MW = Math.ceil(vb.w * R) + 2 * pad;
      const MH = Math.ceil(vb.h * R) + 2 * pad;
      const al = bodyAlpha(items, vb, R, pad, MW, MH);
      const on = new Uint8Array(MW * MH);
      let total = 0;
      for (let i = 0; i < on.length; i++) if (al[i] > 110) { on[i] = 1; total++; }
      const d2 = edtSq(on, MW, MH);
      const need = Math.max(4, total * 0.004);
      const lab = new Int32Array(MW * MH);
      const stack = new Int32Array(MW * MH);
      const pieces = (r) => {
        const r2 = r * r;
        lab.fill(0);
        let n = 0, id = 0;
        for (let i = 0; i < lab.length; i++) {
          if (lab[i] || d2[i] > r2) continue;
          id++;
          let sp = 0, orig = 0;
          stack[sp++] = i;
          lab[i] = id;
          while (sp) {
            const p = stack[--sp];
            if (on[p]) orig++;
            const x = p % MW;
            const nb = [x > 0 ? p - 1 : -1, x < MW - 1 ? p + 1 : -1, p - MW, p + MW];
            for (let k = 0; k < 4; k++) {
              const q = nb[k];
              if (q < 0 || q >= lab.length || lab[q] || d2[q] > r2) continue;
              lab[q] = id;
              stack[sp++] = q;
            }
          }
          if (orig >= need) n++;
        }
        return n;
      };
      const hiPx = rcap * R;
      let lo = 0, hi = hiPx;
      if (pieces(0.5) > 1) {
        if (pieces(hi) > 1) lo = hi;
        else {
          for (let it = 0; it < 10; it++) {
            const mid = (lo + hi) / 2;
            if (pieces(mid) > 1) lo = mid;
            else hi = mid;
          }
        }
      } else hi = 0;
      const r = hi / R;
      D = Math.max(r * 1.7, r + minD, minD);
    } catch (e) {
      D = minD;
    }
    radiusCache = { key, D };
    return D;
  }

  // true when the cut-to-shape acrylic should be ONE joined piece: several lines/icon, or a single
  // line that has 2+ words (the gaps between words are bridged like the gaps between lines)
  function needsMerge(items) {
    if (state.backboardId !== "cut" || !items.length) return false;
    if (items.length > 1) return true;
    const it = items[0];
    return it.kind === "text" && (/\S\s+\S/.test(it.text || "") || hasHindi(it.text));
  }

  let mergeCache = { key: "", loops: [] };
  // outer outline loops in world px; longSide = resolution of the working bitmap
  function mergedLoops(items, longSide) {
    // merged outline for several parts (2-3 lines, text + icon) or a multi-word line; a single word keeps the tight cut
    if (!needsMerge(items)) return [];
    const key = `${itemsKey(items)}|${longSide}`;
    if (mergeCache.key === key) return mergeCache.loops;
    let loops = [];
    try {
      const vb = visualBounds(items);
      const D = closeRadius(items, vb);
      const R = longSide / Math.max(vb.w, vb.h);
      const pad = Math.ceil(D * R) + 4;
      const MW = Math.ceil(vb.w * R) + 2 * pad;
      const MH = Math.ceil(vb.h * R) + 2 * pad;
      const al = bodyAlpha(items, vb, R, pad, MW, MH);
      const N = MW * MH;
      const dR = D * R;
      let d2 = edtSq(al.map((a) => (a > 110 ? 1 : 0)), MW, MH);
      const notDil = new Uint8Array(N);
      const r2 = dR * dR;
      for (let i = 0; i < N; i++) notDil[i] = d2[i] > r2 ? 1 : 0;
      d2 = edtSq(notDil, MW, MH); // distance to the nearest point outside the grown shape
      const out = new Uint8ClampedArray(N * 4);
      const solid = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        const dist = Math.sqrt(d2[i]);
        const v = Math.max(Math.min(1, Math.max(0, 0.5 + (dist - dR))) * 255, al[i]);
        out[i * 4 + 3] = v;
        if (v >= 128) solid[i] = 1;
      }
      // fill every hole: background not reachable from the border becomes solid
      const reach = new Uint8Array(N);
      const st = new Int32Array(N);
      let sp = 0;
      const seed = (i) => { if (!solid[i] && !reach[i]) { reach[i] = 1; st[sp++] = i; } };
      for (let x = 0; x < MW; x++) { seed(x); seed((MH - 1) * MW + x); }
      for (let y = 0; y < MH; y++) { seed(y * MW); seed(y * MW + MW - 1); }
      while (sp) {
        const p = st[--sp];
        const x = p % MW;
        if (x > 0) seed(p - 1);
        if (x < MW - 1) seed(p + 1);
        if (p >= MW) seed(p - MW);
        if (p + MW < N) seed(p + MW);
      }
      for (let i = 0; i < N; i++) if (!reach[i]) out[i * 4 + 3] = 255;
      const raw = traceMask(out, MW, MH);
      loops = raw
        .filter((l) => loopArea(l) > 6)
        .map((l) => simplifyClosed(l, 0.35).map(([x, y]) => [vb.x + (x + 0.5 - pad) / R, vb.y + (y + 0.5 - pad) / R]));
    } catch (e) {
      console.error(e);
      loops = [];
    }
    mergeCache = { key, loops };
    return loops;
  }

  function paintLoops(g, loops, color, extra) {
    if (!loops.length) return;
    g.save();
    g.beginPath();
    loops.forEach((l) => {
      l.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
    });
    g.fillStyle = g.strokeStyle = color;
    g.fill();
    if (extra > 0) {
      g.lineWidth = extra;
      g.lineJoin = "round";
      g.stroke();
    }
    g.restore();
  }

  function drawStage(items, color, fast) {
    const stage = $("preview-stage");
    const cv = $("sign-canvas");
    if (!stage || !cv) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    if (!sw || !sh) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(sw * dpr);
    const Hh = Math.round(sh * dpr);
    [cv, bodyCv, rimCv].forEach((c) => {
      if (c.width !== W || c.height !== Hh) {
        c.width = W;
        c.height = Hh;
      }
    });
    const ctx = cv.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, Hh);
    if (!items.length) return;

    const fam = fontFam();
    const k = view.scale * dpr; // world px -> canvas px
    const T = [k, 0, 0, k, view.tx * dpr, view.ty * dpr];
    const cut = state.backboardId === "cut";
    const textAt = (it) => ({
      x: it.cx - it.w / 2 - it.offX,
      y: it.cy - it.h / 2 - it.offY,
    });
    const setupText = (g, it) => {
      g.font = `${it.fs}px ${fam}`;
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.lineJoin = "round";
      g.lineCap = "round";
    };

    const pal = { body: "#e8f2ff", bodyAlpha: cutoutTune.bodyAlpha, rim: "#d4dae4", rimAlpha: cutoutTune.rimAlpha };

    if (cut) {
      const bg = bodyCv.getContext("2d");
      const rg = rimCv.getContext("2d");
      [bg, rg].forEach((g) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, W, Hh);
        g.setTransform(...T);
      });
      const rimW = cutoutTune.rimPx / view.scale; // outline thickness = rimPx screen pixels
      const loops = mergedLoops(items, fast ? 420 : 1000);
      if (loops.length) {
        paintLoops(bg, loops, pal.body, 0);
        paintLoops(rg, loops, pal.rim, 2 * rimW);
      } else {
        paintBody(bg, items, pal.body, 0);
        paintBody(rg, items, pal.rim, 2 * rimW);
      }
      // outline = (body grown by rimW) minus body
      rg.setTransform(1, 0, 0, 1, 0, 0);
      rg.globalCompositeOperation = "destination-out";
      rg.drawImage(bodyCv, 0, 0);
      rg.globalCompositeOperation = "source-over";

      ctx.globalAlpha = pal.bodyAlpha;
      ctx.drawImage(bodyCv, 0, 0);
      ctx.globalAlpha = 1;
    }

    // neon glow + white tube core
    ctx.save();
    ctx.setTransform(...T);
    const drawFill = (it, dx = 0) => {
      if (it.kind === "text") {
        const { x, y } = textAt(it);
        setupText(ctx, it);
        fillLine(ctx, it, x + dx, y);
      } else {
        ctx.drawImage(it.img, it.cx - it.w / 2 + dx, it.cy - it.h / 2, it.w, it.h);
      }
    };
    const drawIconLayer = (it, layer, dx = 0) => {
      ctx.drawImage(layer.img, it.cx - it.w / 2 + dx, it.cy - it.h / 2, it.w, it.h);
    };
    // Unlit multi-colour icons become one white tube silhouette, just like the
    // single-colour icons, instead of keeping their coloured artwork visible.
    const drawOffFill = (it, dx = 0) => {
      if (it.kind === "icon" && it.multi) {
        const sil = silhouette(it, "#ffffff");
        ctx.drawImage(sil, it.cx - it.w / 2 + dx, it.cy - it.h / 2, it.w, it.h);
      } else {
        drawFill(it, dx);
      }
    };
    const thin = tubeThinFor(items);
    const rPx = thin * k;
    const erode = rPx >= 0.35;
    // when eroding, the glow passes draw only their shadow (glyph itself is drawn off-canvas), so the
    // white core can be drawn thinner afterwards
    const OFF = W + 2000; // canvas px
    const dxW = erode ? -OFF / k : 0;
    const drawGlowItem = (it, dx, alpha, blur) => {
      if (it.kind === "icon" && it.multi && it.layers && it.layers.length) {
        // Each tube colour gets its own glow so a multi-colour icon blooms in
        // the same colours as the artwork, not in one flat selected colour.
        it.layers.forEach((layer) => {
          const c = layer.rgb || hexRgb(layer.color);
          ctx.shadowColor = `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
          ctx.shadowBlur = blur;
          ctx.shadowOffsetX = erode ? OFF : 0;
          drawIconLayer(it, layer, dx);
        });
      } else {
        const itemColor = colorForItem(it, color);
        ctx.shadowColor = `rgba(${itemColor.r}, ${itemColor.g}, ${itemColor.b}, ${alpha})`;
        ctx.shadowBlur = blur;
        ctx.shadowOffsetX = erode ? OFF : 0;
        drawFill(it, dx);
      }
    };
    if (state.powerOn && color) {
      const rgba = (a) => `rgba(${color.r}, ${color.g}, ${color.b}, ${a})`;
      // Neon Mantra-inspired tube treatment: a soft, coloured outer bloom,
      // progressively tighter inner glow, and a crisp white tube centre.
      // Each line keeps its own selected colour; the effect never forces green.
      // While dragging, skip the widest bloom pass for smoother interaction.
      // Flex LED preview: preserve the font's white tube silhouette and proportions.
      // Keep the coloured bloom tighter so it reads as light emitted by a fixed tube,
      // rather than making the apparent tube itself look thicker. These are visual-only
      // glow values; they do not alter physical sizing, font metrics, or manufacturing data.
      // v1.9.4: tighter inner glow so the bright core no longer reads thicker than the real tube
      // (matches the crisp white-core look of Neon Mantra). Visual-only.
      const glowPasses = [
        [42, 0.22],
        [24, 0.36],
        [13, 0.55],
        [6, 0.78],
        [2.5, 0.60],
      ];
      glowPasses.slice(fast ? 1 : 0).forEach(([blur, alpha]) => {
        ctx.fillStyle = "#ffffff";
        items.forEach((it) => drawGlowItem(it, dxW, alpha, blur * k * Math.pow(it.s, 0.6)));
      });
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;

      // Full-glyph coloured tube layer so the neon colour stays rich (like the Text Preview reference)
      items.forEach((it) => {
        if (it.kind === "icon" && it.multi && it.layers && it.layers.length) {
          it.layers.forEach((layer) => drawIconLayer(it, layer, 0));
        } else if (it.kind === "icon") {
          const itemColor = colorForItem(it, color);
          const sil = silhouette(it, `rgb(${itemColor.r},${itemColor.g},${itemColor.b})`);
          ctx.drawImage(sil, it.cx - it.w / 2, it.cy - it.h / 2, it.w, it.h);
        } else {
          const itemColor = colorForItem(it, color);
          ctx.fillStyle = `rgb(${itemColor.r},${itemColor.g},${itemColor.b})`;
          drawFill(it, 0);
        }
      });

      ctx.fillStyle = "#ffffff";
      // Softened white-hot tube core over the coloured tube
      if (erode) {
        const mk = (id) => {
          const c = tubeCanvases;
          if (!c[id]) c[id] = document.createElement("canvas");
          if (c[id].width !== W || c[id].height !== Hh) {
            c[id].width = W;
            c[id].height = Hh;
          }
          const g = c[id].getContext("2d");
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalCompositeOperation = "source-over";
          g.globalAlpha = 1;
          g.clearRect(0, 0, W, Hh);
          return [c[id], g];
        };
        const [maskCv, mg] = mk("mask");
        const [invCv, ig] = mk("inv");
        const [coreCv, cg] = mk("core");
        // mask = glyph fill
        mg.setTransform(...T);
        mg.fillStyle = "#fff";
        items.forEach((it) => {
          if (it.kind === "text") {
            const { x, y } = textAt(it);
            setupText(mg, it);
            fillLine(mg, it, x, y);
          } else {
            mg.drawImage(it.img, it.cx - it.w / 2, it.cy - it.h / 2, it.w, it.h);
          }
        });
        // inverse of the mask
        ig.fillStyle = "#fff";
        ig.fillRect(0, 0, W, Hh);
        ig.globalCompositeOperation = "destination-out";
        ig.drawImage(maskCv, 0, 0);
        // core = mask minus (inverse shifted outward in every direction)
        cg.drawImage(maskCv, 0, 0);
        cg.globalCompositeOperation = "destination-out";
        const steps = fast ? 8 : 16;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          cg.drawImage(invCv, Math.cos(a) * rPx, Math.sin(a) * rPx);
        }
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 0.48;
        ctx.drawImage(coreCv, 0, 0);
        ctx.restore();
      } else {
        // Flatten all glyphs into one opaque mask first. Script fonts overlap their
        // connectors; drawing the translucent white core directly would paint those
        // overlaps twice and leave bright white streaks inside the tube.
        const c = tubeCanvases;
        if (!c.flatCore) c.flatCore = document.createElement("canvas");
        if (c.flatCore.width !== W || c.flatCore.height !== Hh) {
          c.flatCore.width = W;
          c.flatCore.height = Hh;
        }
        const cg = c.flatCore.getContext("2d");
        cg.setTransform(1, 0, 0, 1, 0, 0);
        cg.globalCompositeOperation = "source-over";
        cg.globalAlpha = 1;
        cg.clearRect(0, 0, W, Hh);
        cg.setTransform(...T);
        cg.fillStyle = "#ffffff";
        items.forEach((it) => {
          if (it.kind === "icon") {
            const sil = silhouette(it, "#ffffff");
            cg.drawImage(sil, it.cx - it.w / 2, it.cy - it.h / 2, it.w, it.h);
          } else {
            const { x, y } = textAt(it);
            setupText(cg, it);
            fillLine(cg, it, x, y);
          }
        });
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 0.42;
        ctx.drawImage(c.flatCore, 0, 0);
        ctx.restore();
      }
    } else {
      ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
      ctx.shadowBlur = 2 * dpr;
      ctx.shadowOffsetY = 1 * dpr;
      ctx.fillStyle = "rgba(236, 240, 246, 0.72)";
      ctx.globalAlpha = 0.9;
      items.forEach(drawOffFill);
    }
    ctx.restore();

    // sharp outline on top, so the glow can never blur it
    if (cut) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = pal.rimAlpha;
      ctx.drawImage(rimCv, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  // acrylic backing for the non-"cut" styles is a plain DOM box behind the canvas
  function syncBoard(items) {
    const board = $("backing-board");
    if (!board) return;
    const m = byId(P.backboards, state.backboardId);
    const bc = byId(P.backingColors, state.backingColorId);
    board.className = `backing-board shape-${m.id} color-${bc.id}`;
    const vb = visualBounds(items);
    if (m.id === "cut" || !vb) {
      board.style.display = "none";
      return;
    }
    board.style.display = "block";
    board.style.left = `${view.tx + vb.x * view.scale}px`;
    board.style.top = `${view.ty + vb.y * view.scale}px`;
    board.style.width = `${vb.w * view.scale}px`;
    board.style.height = `${vb.h * view.scale}px`;
  }

  /* ------------------------------------------------------------------------------------------
   * Selection boxes (DOM on top of the canvas): hit areas, corner handles, size read-out
   * ---------------------------------------------------------------------------------------- */
  function syncHits(items) {
    const layer = $("line-layer");
    if (!layer) return;
    const seen = {};
    items.forEach((it) => {
      seen[it.id] = true;
      let el = layer.querySelector(`[data-id="${it.id}"]`);
      if (!el) {
        el = document.createElement("div");
        el.className = "line-hit";
        el.dataset.id = it.id;
        el.innerHTML =
          '<i class="h h-nw" data-corner="nw"></i><i class="h h-ne" data-corner="ne"></i><i class="h h-sw" data-corner="sw"></i><i class="h h-se" data-corner="se"></i><span class="sel-info"></span>' +
          (it.kind === "text" ? '<i class="h h-n" data-edge="n" title="Stretch height"></i><i class="h h-s" data-edge="s" title="Stretch height"></i>' : "");
        layer.appendChild(el);
      }
      const pad = (state.backboardId === "cut" ? strokeOf(it) / 2 : 0) * view.scale + 4;
      const b = itemBox(it);
      el.style.left = `${view.tx + b.x * view.scale - pad}px`;
      el.style.top = `${view.ty + b.y * view.scale - pad}px`;
      el.style.width = `${b.w * view.scale + pad * 2}px`;
      el.style.height = `${b.h * view.scale + pad * 2}px`;
      el.classList.toggle("selected", state.sel === it.id);
      // Each preview item is a real keyboard stop. Enter/Space selects it; arrow keys move it.
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      el.setAttribute("aria-pressed", String(state.sel === it.id));
      const editHint = it.kind === "text" ? " Double-click or double-tap to edit text." : "";
      el.setAttribute("aria-label", `${it.label}${state.sel === it.id ? ", selected" : ""}. Press Enter or Space to select. Use arrow keys to move; Shift plus arrow for larger movement; Alt plus arrow to resize.${editHint}`);
      if (it.kind === "text") el.title = "Double-click or double-tap to edit text";
      else el.removeAttribute("title");
      const info = el.querySelector(".sel-info");
      const smallIn = it.kind === "text" && it.minG && curPpi ? it.minG / curPpi : null;
      if (info) info.textContent = state.sel === it.id && curPpi ? `${it.label} · ${(it.h / curPpi).toFixed(1)}" tall${smallIn ? ` · smallest letter ${smallIn.toFixed(1)}"` : ""}${it.sy > 1 ? ` · height +${Math.round((it.sy - 1) * 100)}%` : ""}` : "";
      el.classList.toggle("warn", Boolean(smallIn && smallIn < requiredLetterIn() - 0.05));
    });
    layer.querySelectorAll(".line-hit").forEach((el) => {
      if (!seen[el.dataset.id]) el.remove();
    });
  }

  function iconMinText() {
    const min = iconMinSize(byId(C.icons, state.iconId));
    const up = (n) => (Math.ceil(n * 2) / 2).toString();
    return min ? `Smallest size we can make this icon: ${up(min.artW)}" wide × ${up(min.artH)}" tall` : "";
  }

  let noteTimer = null;
  function limitNoteMessage() {
    const w = LIM.maxWidthIn / 12;
    const h = LIM.maxHeightIn / 12;
    const phone = C.phoneDisplay || (C.whatsapp ? `+${C.whatsapp}` : "");
    return `Size auto-reduced to fit our ${w} ft × ${h} ft maximum. Need a larger sign? Request a custom quote${phone ? ` on WhatsApp ${phone}` : " via WhatsApp"}.`;
  }
  function showLimitPrompt() {
    showNote(limitNoteMessage(), 8000);
  }
  function hideNote() {
    clearTimeout(noteTimer);
    const n = $("limit-note");
    if (n) n.classList.remove("show");
  }
  function showNote(msg, duration) {
    const n = $("limit-note");
    if (!n) return;
    const text = $("limit-note-text");
    if (text) text.textContent = msg;
    else n.textContent = msg;
    n.classList.add("show");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(hideNote, duration || 2200);
  }

  /* ------------------------------------------------------------------------------------------
   * Editing gestures: move (drag the line) and resize (drag a corner handle). Mouse + touch.
   * ---------------------------------------------------------------------------------------- */
  let gesture = null;
  let frameQueued = false;

  function drawFrame() {
    frameQueued = false;
    const items = layoutItems();
    curItems = items;
    const size = byId(P.sizes, state.sizeId);
    curPpi = effPpi(size) || curPpi;
    drawStage(items, byId(C.colors, state.colorId), Boolean(gesture));
    syncBoard(items);
    syncHits(items);
    updateDimLabel(items);
  }
  function queueFrame() {
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(drawFrame);
  }

  function updateDimLabel(items) {
    const dimEl = $("dim-label");
    if (!dimEl) return;
    const wrap = $("preview-dimensions");
    const widthEl = $("dim-width");
    const heightEl = $("dim-height");
    const widthLabel = $("dim-width-label");
    const heightLabel = $("dim-height-label");
    const box = unionBox(items);
    const vb = visualBounds(items);

    if (!box || !vb || !curPpi) {
      wrap?.classList.remove("ready");
      dimEl.textContent = "";
      return;
    }

    // Show the size of the clear acrylic panel (the rectangle drawn around the sign), not the letters.
    const { widthIn, heightIn } = acrylicSizeIn(box, curPpi, items);
    const widthCm = widthIn * 2.54;
    const heightCm = heightIn * 2.54;
    const cm = (n) => n.toFixed(2);
    const inch = (n) => n.toFixed(2);

    if (widthLabel) widthLabel.innerHTML = `${cm(widthCm)}cm<span class="dim-in">${inch(widthIn)}in</span>`;
    if (heightLabel) heightLabel.innerHTML = `${cm(heightCm)}cm<span class="dim-in">${inch(heightIn)}in</span>`;
    dimEl.textContent = `Acrylic size approx. ${cm(widthCm)} cm wide × ${cm(heightCm)} cm tall (${inch(widthIn)} in × ${inch(heightIn)} in)`;

    // The dimension lines frame the acrylic panel and the read-out is that panel's size.
    const sx = view.tx + vb.x * view.scale;
    const sy = view.ty + vb.y * view.scale;
    const sw = vb.w * view.scale;
    const sh = vb.h * view.scale;
    const gap = window.innerWidth <= 960 ? 9 : 12;

    if (widthEl) {
      widthEl.style.left = `${sx}px`;
      widthEl.style.top = `${sy + sh + gap}px`;
      widthEl.style.width = `${sw}px`;
    }
    if (heightEl) {
      heightEl.style.left = `${sx + sw + gap}px`;
      heightEl.style.top = `${sy}px`;
      heightEl.style.height = `${sh}px`;
    }
    wrap?.classList.add("ready");
  }

  function stagePoint(e) {
    const r = $("preview-stage").getBoundingClientRect();
    return { x: (e.clientX - r.left - view.tx) / view.scale, y: (e.clientY - r.top - view.ty) / view.scale };
  }

  function bindEditor() {
    const layer = $("line-layer");
    const stage = $("preview-stage");
    if (!layer || !stage) return;

    let lastTextTap = null;
    const editTextLine = (id) => {
      const match = /^l(\d+)$/.exec(id || "");
      const textEl = $("neon-text");
      if (!match || !textEl) return;
      const idx = Number(match[1]);
      const lines = String(textEl.value || "").split("\n");
      if (idx < 0 || idx >= lines.length) return;
      let caret = 0;
      for (let i = 0; i < idx; i++) caret += lines[i].length + 1;
      caret += lines[idx].length;
      state.sel = id;
      renderColorControls();
      queueFrame();
      try { textEl.focus({ preventScroll: true }); } catch (err) { textEl.focus(); }
      // Keep the wording intact: place a collapsed caret at the end of the tapped line,
      // never select the line (which would make the next keystroke replace/delete it).
      try { textEl.setSelectionRange(caret, caret); } catch (_) {}
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      textEl.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    };

    layer.addEventListener("pointerdown", (e) => {
      const hit = e.target.closest(".line-hit");
      if (!hit) return;
      const id = hit.dataset.id;
      const it = curItems.find((i) => i.id === id);
      if (!it) return;
      const handle = e.target.closest(".h");
      if (!handle && it.kind === "text") {
        const now = performance.now();
        const last = lastTextTap;
        if (!gesture && last && last.id === id && now - last.t <= 500 && Math.hypot(e.clientX - last.x, e.clientY - last.y) <= 32) {
          lastTextTap = null;
          e.preventDefault();
          editTextLine(id);
          return;
        }
        lastTextTap = gesture ? null : { id, t: now, x: e.clientX, y: e.clientY };
      } else {
        lastTextTap = null;
      }
      state.sel = id;
      try { hit.focus({ preventScroll: true }); } catch (err) { hit.focus(); }
      renderColorControls();
      const rec = state.layout[id];
      const b = itemBox(it);
      const corners = { nw: [b.x, b.y], ne: [b.x + b.w, b.y], sw: [b.x, b.y + b.h], se: [b.x + b.w, b.y + b.h] };
      const opp = { nw: "se", ne: "sw", sw: "ne", se: "nw" };
      const edge = handle ? handle.dataset.edge : null;
      gesture = {
        type: edge ? "stretch" : handle ? "resize" : "move",
        edge,
        sy0: state.stretch[id] || 1,
        id,
        startX: e.clientX,
        startY: e.clientY,
        rec0: { ...rec },
        h0: it.h,
        s0: it.s,
        unitG: it.minG ? it.minG / it.s : 0, // smallest-letter height per 1.0 of scale (world px)
        c0: handle && !edge ? corners[handle.dataset.corner] : null,
        anchor: handle && !edge ? corners[opp[handle.dataset.corner]] : null,
        minNoted: false,
        maxNoted: false,
      };
      try {
        hit.setPointerCapture(e.pointerId);
      } catch (err) {}
      e.preventDefault();
      queueFrame();
    });

    layer.addEventListener("pointermove", (e) => {
      if (!gesture) return;
      const g = gesture;
      const rec = state.layout[g.id];
      if (!rec) return;
      if (!g.moved) {
        // a plain click/tap only selects; real editing starts after a few pixels of movement
        if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 3) return;
        g.moved = true;
        lastTextTap = null;
        if (g.type !== "stretch") state.dirty = true;
      }
      const prev = { ...rec };
      const prevSy = state.stretch[g.id] || 1;
      const activeSize = byId(P.sizes, state.sizeId);
      const panelFits = () => {
        const its = layoutItems();
        const ppi = effPpi(activeSize) || curPpi;
        return withinLimits(its, ppi);
      };
      let hitLimit = false;
      if (g.type === "stretch") {
        const dy = ((e.clientY - g.startY) / view.scale) * (g.edge === "s" ? 1 : -1);
        const h1 = g.h0 / g.sy0; // unstretched height
        const wanted = Math.round(Math.min(MAX_STRETCH, Math.max(1, g.sy0 + dy / h1)) * 100) / 100;
        const applyStretch = (sy) => {
          state.stretch[g.id] = sy;
          // keep the opposite edge still
          rec.cy = g.rec0.cy + ((h1 * (sy - g.sy0)) / 2) * (g.edge === "s" ? 1 : -1);
        };
        applyStretch(wanted);
        if (!panelFits() && wanted > prevSy) {
          // Clamp to the largest height stretch that fits inside the 8 x 4 ft panel.
          let lo = prevSy;
          let hi = wanted;
          for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) / 2;
            applyStretch(mid);
            if (panelFits()) lo = mid;
            else hi = mid;
          }
          const clamped = Math.max(prevSy, Math.floor(lo * 100) / 100);
          applyStretch(clamped);
          if (!panelFits()) applyStretch(prevSy);
          hitLimit = true;
        } else if (!panelFits()) {
          applyStretch(prevSy);
        }
      } else if (g.type === "move") {
        const wantedCx = g.rec0.cx + (e.clientX - g.startX) / view.scale;
        const wantedCy = g.rec0.cy + (e.clientY - g.startY) / view.scale;
        const applyMove = (t) => {
          rec.cx = prev.cx + (wantedCx - prev.cx) * t;
          rec.cy = prev.cy + (wantedCy - prev.cy) * t;
        };
        applyMove(1);
        if (!panelFits()) {
          // Stop at the edge of the maximum sheet instead of jumping back to the last frame.
          let lo = 0;
          let hi = 1;
          for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) / 2;
            applyMove(mid);
            if (panelFits()) lo = mid;
            else hi = mid;
          }
          applyMove(lo);
          if (!panelFits()) applyMove(0);
          hitLimit = true;
        }
      } else {
        const p = stagePoint(e);
        const ax = g.anchor[0], ay = g.anchor[1];
        const vx = g.c0[0] - ax, vy = g.c0[1] - ay;
        let f = ((p.x - ax) * vx + (p.y - ay) * vy) / (vx * vx + vy * vy);
        let s = g.s0 * f;
        // smallest allowed letter height
        const smallSize = P.sizes[0];
        const tierRatio = smallSize && activeSize ? tierMinimumLetterIn(activeSize) / requiredLetterIn() : 1;
        const sMin = g.unitG ? (requiredLetterIn() * tierRatio * curPpi) / g.unitG : (LIM.minLetterIn * tierRatio * curPpi) / (g.h0 / g.s0);
        const sFloor = g.id === "icon" ? iconMinScale() : sMin;
        if (s < sFloor) {
          s = sFloor;
          if (!g.minNoted) {
            showNote(g.id === "icon" ? iconMinText() : g.unitG ? `Smallest letter must be at least ${requiredLetterIn()}" (${(requiredLetterIn() * 2.54).toFixed(1)} cm)` : `Smallest height is ${LIM.minLetterIn}" (${Math.round(LIM.minLetterIn * 2.54)} cm)`);
            g.minNoted = true;
          }
        }
        s = Math.min(MAX_SCALE, s);
        const applyResize = (nextS) => {
          const kk = nextS / g.s0;
          rec.s = nextS;
          rec.cx = ax + (g.rec0.cx - ax) * kk;
          rec.cy = ay + (g.rec0.cy - ay) * kk;
        };
        applyResize(s);
        if (!panelFits()) {
          // Auto-reduce to the largest scale that fits the 8 x 4 ft sheet.
          const loStart = Math.min(prev.s, s);
          if (s > loStart) {
            let lo = loStart;
            let hi = s;
            for (let i = 0; i < 16; i++) {
              const mid = (lo + hi) / 2;
              applyResize(mid);
              if (panelFits()) lo = mid;
              else hi = mid;
            }
            applyResize(lo);
            if (!panelFits()) applyResize(prev.s);
          } else {
            applyResize(prev.s);
          }
          hitLimit = true;
        }
      }
      if (hitLimit && !g.maxNoted) {
        g.maxNoted = true;
        showLimitPrompt();
      }
      queueFrame();
    });

    const end = () => {
      if (!gesture) return;
      gesture = null;
      const items = layoutItems();
      renderPreview({ fit: overflowsStage(items) });
    };
    layer.addEventListener("pointerup", end);
    layer.addEventListener("pointercancel", end);

    // click on empty stage = deselect
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".line-hit, .preview-tools, .spacing-pill, button")) return;
      if (state.sel) {
        state.sel = null;
        renderColorControls();
        queueFrame();
      }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault(); stepHistory(e.shiftKey ? 1 : -1); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); stepHistory(1); return; }
      const focusedHit = e.target.closest?.(".line-hit");
      if (focusedHit && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        state.sel = focusedHit.dataset.id;
        renderColorControls();
        queueFrame();
        return;
      }
      // Delete / Backspace removes the selected icon or text line (ignored while typing in a field)
      if ((e.key === "Delete" || e.key === "Backspace") && state.sel) {
        const t = e.target;
        const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
        if (!typing) {
          if (state.sel === "icon" && state.iconId) {
            e.preventDefault();
            state.iconId = "";
            delete state.layout.icon;
            state.sel = null;
            renderOptionButtons();
            renderColorControls();
            renderPreview();
            setTimeout(pushHistory, 0);
            return;
          }
          const lineMatch = /^l(\d+)$/.exec(state.sel);
          if (lineMatch) {
            e.preventDefault();
            const idx = Number(lineMatch[1]);
            const lines = String(state.text || "").split("\n");
            if (idx >= 0 && idx < lines.length) {
              lines.splice(idx, 1);
              state.text = lines.join("\n");
              const textEl = $("neon-text");
              if (textEl) textEl.value = state.text;
              // Shift per-line layout, stretch, and colour overrides down by 1
              for (let k = idx; k < lines.length; k++) {
                const curK = "l" + k, nxtK = "l" + (k + 1);
                if (state.layout[nxtK]) state.layout[curK] = state.layout[nxtK]; else delete state.layout[curK];
                if (state.stretch[nxtK]) state.stretch[curK] = state.stretch[nxtK]; else delete state.stretch[curK];
                if (state.itemColors[nxtK]) state.itemColors[curK] = state.itemColors[nxtK]; else delete state.itemColors[curK];
              }
              const lastK = "l" + lines.length;
              delete state.layout[lastK];
              delete state.stretch[lastK];
              delete state.itemColors[lastK];
              state.sel = null;
              renderColorControls();
              applyAutoFit();
              return;
            }
          }
        }
      }
      if (e.key === "Escape" && state.sel) {
        state.sel = null; renderColorControls(); queueFrame(); return;
      }
      const arrowKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (state.sel && focusedHit && arrowKeys.includes(e.key)) {
        e.preventDefault();
        const item = curItems.find((it) => it.id === state.sel); if (!item) return;
        const baseRec = state.layout[item.id] || { s: item.s, cx: item.cx, cy: item.cy };
        const previous = { ...baseRec };
        const current = { ...baseRec };
        const wasDirty = state.dirty;
        if (e.altKey) {
          // Alt + arrows resizes the selected item without requiring a pointer gesture.
          const factor = e.shiftKey ? 1.05 : 1.01;
          const floor = item.id === "icon" ? iconMinScale() : 0;
          const wanted = item.s * (e.key === "ArrowDown" || e.key === "ArrowLeft" ? 1 / factor : factor);
          if (wanted < floor) showNote(iconMinText());
          current.s = Math.max(0.05, floor, Math.min(MAX_SCALE, wanted));
        } else {
          const step = e.shiftKey ? 10 : 2;
          if (e.key === "ArrowLeft") current.cx -= step;
          if (e.key === "ArrowRight") current.cx += step;
          if (e.key === "ArrowUp") current.cy -= step;
          if (e.key === "ArrowDown") current.cy += step;
        }
        const applyRec = (rec) => { state.layout[item.id] = { ...rec }; };
        const measuredFits = () => {
          const its = layoutItems();
          const ppi = effPpi(byId(P.sizes, state.sizeId)) || curPpi;
          return { its, ppi, fits: withinLimits(its, ppi) };
        };
        applyRec(current);
        state.dirty = true;
        let probe = measuredFits();
        const kbSmallest = smallestPx(probe.its);
        if (kbSmallest && kbSmallest < requiredLetterIn() * probe.ppi - 0.05) {
          applyRec(previous);
          state.dirty = wasDirty;
          showNote(`Smallest letter must be at least ${requiredLetterIn()}" (${(requiredLetterIn() * 2.54).toFixed(1)} cm)`);
          return;
        }
        if (!probe.fits) {
          if (e.altKey && current.s > previous.s) {
            // Clamp keyboard resize to the largest scale that fits the sheet.
            applyRec(previous);
            const baseProbe = measuredFits();
            let lo = previous.s;
            let hi = current.s;
            if (baseProbe.fits) {
              for (let i = 0; i < 16; i++) {
                const mid = (lo + hi) / 2;
                applyRec({ ...previous, s: mid });
                probe = measuredFits();
                if (probe.fits) lo = mid;
                else hi = mid;
              }
              applyRec({ ...previous, s: lo });
              if (!measuredFits().fits) applyRec(previous);
            } else {
              applyRec(previous);
            }
          } else {
            applyRec(previous);
            state.dirty = wasDirty;
          }
          showLimitPrompt();
          renderPreview({ fit: false });
          setTimeout(pushHistory, 0);
          return;
        }
        state.dirty = true;
        renderPreview({ fit: false });
        setTimeout(pushHistory, 0);
      }
    });
  }

  /* ------------------------------------------------------------------------------------------
   * Alignment, spacing, reset (re-stack the lines; keeps each line's own size)
   * ---------------------------------------------------------------------------------------- */
  function restack() {
    const items = measureItems();
    const pos = autoPositions(items);
    items.forEach((it) => (state.layout[it.id] = { s: it.s, cx: pos[it.id].cx, cy: pos[it.id].cy }));
    state.dirty = items.some((it) => Math.abs(it.s - 1) > 0.001);
  }
  function setAlign(a) {
    state.align = a;
    restack();
    renderPreview();
  }
  function bumpGap(dir) {
    state.gap = Math.min(GAP_MAX, Math.max(GAP_MIN, Math.round((state.gap + dir * 0.1) * 10) / 10));
    restack();
    renderPreview();
  }
  function resetLayout() {
    state.layout = {};
    state.stretch = {};
    state.dirty = false;
    state.gap = 1;
    state.zoom = 1;
    state.sel = null;
    renderColorControls();
    applyAutoFit();
  }

  /* ------------------------------------------------------------------------------------------
   * Page rendering
   * ---------------------------------------------------------------------------------------- */
  function renderSizeCards(hasIcon) {
    const sizeWrap = $("size-cards");
    if (!sizeWrap) return;
    const box = curItems.length ? unionBox(curItems) : null;
    const sp = smallestPx(curItems);
    const selected = state.sizeId;
    sizeWrap.innerHTML = P.sizes
      .map((z) => {
        let tierBox = box;
        if (box && state.iconId) {
          state.sizeId = z.id;
          tierBox = unionBox(layoutItems());
          state.sizeId = selected;
        }
        const pp = effPpi(z);
        // same numbers as the preview: the real box of the current layout at this size
        const d = tierBox && pp ? dimsFromBox(tierBox, pp, curItems) : presetDims(z, hasIcon);
        const small = sp && pp ? sp / pp : null;
        return `
          <button type="button" class="size-card${z.id === state.sizeId ? " active" : ""}" data-size="${H.esc(z.id)}" aria-pressed="${z.id === state.sizeId}" aria-label="${H.esc(z.label)} size">
            <span class="size-card-head">${H.esc(z.label)}</span>
            <span class="size-card-row">Width: ${d.widthIn}"</span>
            <span class="size-card-row">Height: ${d.heightIn}"</span>
            ${small ? `<span class="size-card-row">Smallest letter: ${small.toFixed(1)}"</span>` : ""}
            <span class="size-card-price">${(() => { const t = totalForSize(z, d); return t ? H.rupees(t) : `From ${H.rupees(z.basePrice)}`; })()}</span>
          </button>`;
      })
      .join("");
    sizeWrap.querySelectorAll("[data-size]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.sizeId = btn.dataset.size;
        applyAutoFit();
      })
    );
    if (state.iconId) layoutItems(); // restore positions for the selected tier
    let note = $("size-note");
    if (!note) {
      note = document.createElement("div");
      note.id = "size-note";
      note.className = "size-note";
      sizeWrap.after(note);
    }
    const targets = P.sizes.map((z) => `${z.label} ${tierMinimumLetterIn(z).toFixed(1)}"`).join(" · ");
    note.textContent = autoPending
      ? `Live font measurement: ${targets}. Finish typing to auto-fit +20% height and the smallest manufacturable size.`
      : `Live manufacturing minimums: ${targets}. Height +20% and the smallest manufacturable size are fitted automatically.`;
    if (state.iconId && iconMinText()) note.textContent += ` ${iconMinText()}.`;
  }

  function renderPreview(opts) {
    const o = opts || {};
    // Text box: two lines by default, grows with the text
    const box2 = $("neon-text");
    if (box2) {
      box2.style.height = "auto";
      box2.style.height = `${box2.scrollHeight + box2.offsetHeight - box2.clientHeight}px`;
    }
    if (hasHindi(state.text) && !byId(C.fonts, state.fontId).hindi) {
      const hindiFont = C.fonts.find((f) => f.hindi);
      if (hindiFont) {
        state.fontId = hindiFont.id;
        setAutoStretch();
        renderOptionButtons();
        showNote(`Hindi text uses a Hindi font: ${hindiFont.label}.`, 3000);
      }
    }
    const font = byId(C.fonts, state.fontId);
    const color = byId(C.colors, state.colorId);
    const icon = byId(C.icons, state.iconId);
    const iconMulti = iconIsMulti(icon);

    // Never calculate physical dimensions with a fallback font. Wait for the selected
    // webfont first; otherwise its glyph heights can be cached as the wrong font's metrics.
    if (document.fonts && !fontReady(font.family)) {
      let pending = fontLoadPromises.get(font.family);
      if (!pending) {
        pending = loadFontFor(font.family).then((loaded) => {
          fontLoadPromises.delete(font.family);
          if (loaded && fontReady(font.family)) {
            clearFontMetricsCache();
            renderPreview();
          }
        });
        fontLoadPromises.set(font.family, pending);
      }
      return;
    }

    const autoFitted = fitToMaxLimit();
    const m = calcMetrics();

    const stage = $("preview-stage");
    const badgeEl = $("preview-badge");
    const totalEl = $("total-price");
    const sizeHintEl = $("size-summary");
    const fontNameEl = $("selected-font-name");
    const colorNameEl = $("selected-color-name");
    const powerBtn = $("power-btn");
    const waBtn = $("wa-order-btn");

    if (stage) stage.style.backgroundImage = C.darkStageWall ? `url("${C.darkStageWall}")` : "";

    const items = layoutItems();
    curItems = items;
    curPpi = effPpi(m.size) || curPpi;
    const reqIn = requiredLetterIn();
    const spx = smallestPx(items);
    if (o.fit !== false) fitView(items);
    drawStage(items, color);
    syncBoard(items);
    syncHits(items);
    updateDimLabel(items);

    const box = unionBox(items);
    const dims = dimsFromBox(box, curPpi, items);
    applyAreaPricing(m, box ? dims : null);
    const stillOverLimit = Boolean(box && !withinLimits(items, curPpi));
    if (autoFitted || stillOverLimit) {
      showLimitPrompt();
    }

    const formatted = H.rupees(m.price);
    P.addons.forEach((a) => {
      const el = document.querySelector(`[data-addon-price="${a.id}"]`);
      if (!el || !a.percent) return;
      const sel = m.addons.find((x) => x.id === a.id);
      el.textContent = sel && m.price ? `+${H.rupees(sel.amount)} (${a.percent}%)` : `+${a.percent}%`;
    });
    if (badgeEl) badgeEl.textContent = `Est. ${formatted}`;
    if (totalEl) totalEl.textContent = formatted;
    const smallIn = spx ? spx / curPpi : null;
    if (sizeHintEl) sizeHintEl.textContent = `${m.size.label} · ${m.board.label} · Clear Acrylic${m.addons.length ? " · " + m.addons.map((a) => a.label).join(" + ") : ""}${smallIn ? ` · Smallest letter ${smallIn.toFixed(1)}"` : ""}`;
    if (fontNameEl) fontNameEl.textContent = `${font.label} (${font.style})`;
    // The colour controls own the "Line · Colour" label; only override it for a
    // selected fixed-palette icon, which cannot use the normal swatches.
    if (colorNameEl && state.sel === "icon" && iconMulti) colorNameEl.textContent = "Multi-colour icon";
    const lc = $("line-count");
    if (lc) lc.textContent = `${Math.max(1, visibleLines().length)}/${MAX_LINES} lines`;

    renderSizeCards(m.hasIcon);

    document.querySelectorAll("[data-align]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.align === state.align)));

    if (powerBtn) {
      powerBtn.setAttribute("aria-pressed", String(state.powerOn));
      powerBtn.textContent = state.powerOn ? "Light: ON" : "Light: OFF";
    }
    $("tool-light")?.setAttribute("aria-pressed", String(state.powerOn));

    const joined = needsMerge(items);
    const hintEl = $("backing-hint");
    if (hintEl) {
      hintEl.textContent =
        state.backboardId === "rectangle"
          ? "Clear rectangular acrylic around your sign. No extra charge."
          : joined
          ? "Clear acrylic cut in one smooth outer outline around all your lines, words and icon. Nothing is cut out inside the letters."
          : "Clear acrylic cut closely around your letters.";
    }

    if (waBtn) {
      const textItems = items.filter((it) => it.kind === "text");
      const lineHeights = textItems.map((it) => `${(it.h / curPpi).toFixed(1)}"`).join(" / ");
      const msg = [
        `Hi ${C.brand}, I'd like to order a Custom LED Neon Sign:`,
        `• Text: ${m.lines.filter((l) => l.trim()).join(" / ") || "(Icon only)"}`,
        `• Font: ${font.label}`,
        `• Default colour: ${color.name}`,
        ...items.filter((it) => state.itemColors[it.id] && !(it.kind === "icon" && it.multi)).map((it) => `• ${it.label} colour: ${byId(C.colors, state.itemColors[it.id]).name}`),
        `• Icon: ${icon.name}${iconMulti ? " (multi-colour)" : ""}`,
        ...(iconMulti ? ["• Icon palette: fixed multi-colour"] : []),
        `• Size: ${m.size.label} (acrylic ~${dims.widthIn}" × ${dims.heightIn}" / ${dims.widthCm} × ${dims.heightCm} cm)`,
        ...textItems.filter((it) => it.sy > 1).map((it) => `• ${it.label} height stretch: +${Math.round((it.sy - 1) * 100)}%`),
        textItems.length > 1 || state.dirty ? `• Line heights: ${lineHeights}` : "",
        smallIn ? `• Smallest letter: ${smallIn.toFixed(1)}"` : "",
        textItems.length > 1 ? `• Alignment: ${state.align}` : "",
        state.dirty ? "• Layout was adjusted by the customer (open the design link to see it)" : "",
        `• Backboard: ${m.board.label} (Clear Acrylic)${joined ? " (one smooth outer outline joining all lines / words)" : ""}`,
        `• Add-ons: ${m.addons.length ? m.addons.map((a) => `${a.label} (+${H.rupees(a.amount)})`).join(", ") : "None (indoor 12V + power adapter included)"}`,
        state.note.trim() ? `• Note: ${state.note.trim()}` : "",
        `• Estimated Price: ${formatted}`,
        `• Design Link: ${shareUrl()}`,
      ]
        .filter(Boolean)
        .join("\n");
      waBtn.href = H.waUrl(msg);
      const mWa = $("mobile-wa-btn");
      if (mWa) mWa.href = waBtn.href;
    }
    const mTotal = $("mobile-total");
    if (mTotal) mTotal.textContent = formatted;
    const mPrice = $("preview-price");
    if (mPrice) mPrice.textContent = formatted;
  }

  let colorNoteName = "";

  function renderColorControls() {
    const swatchWrap = $("swatch-grid");
    if (!swatchWrap) return;
    const slider = $("swatch-slider");
    const prevBtn = $("swatch-prev");
    const nextBtn = $("swatch-next");
    if (slider && !slider.dataset.controlsBound) {
      slider.dataset.controlsBound = "1";
      const updateSlider = () => {
        const compact = window.matchMedia("(max-width: 600px)").matches;
        const hasOverflow = swatchWrap.scrollWidth > swatchWrap.clientWidth + 1;
        const showSlider = compact && hasOverflow;
        slider.classList.toggle("has-overflow", showSlider);
        if (prevBtn) prevBtn.hidden = !showSlider || swatchWrap.scrollLeft <= 2;
        if (nextBtn) nextBtn.hidden = !showSlider || swatchWrap.scrollLeft + swatchWrap.clientWidth >= swatchWrap.scrollWidth - 2;
      };
      prevBtn?.addEventListener("click", () => swatchWrap.scrollBy({ left: -Math.max(110, swatchWrap.clientWidth * .65), behavior: "smooth" }));
      nextBtn?.addEventListener("click", () => swatchWrap.scrollBy({ left: Math.max(110, swatchWrap.clientWidth * .65), behavior: "smooth" }));
      swatchWrap.addEventListener("scroll", updateSlider, { passive: true });
      if (window.ResizeObserver) {
        const sliderObserver = new ResizeObserver(() => requestAnimationFrame(updateSlider));
        sliderObserver.observe(slider);
        sliderObserver.observe(swatchWrap);
      }
      window.addEventListener("resize", updateSlider, { passive: true });
      window.addEventListener("orientationchange", updateSlider, { passive: true });
      slider._updateSwatchSlider = updateSlider;
      requestAnimationFrame(() => requestAnimationFrame(updateSlider));
    }
    const selected = state.sel ? curItems.find((it) => it.id === state.sel) : null;
    const label = $("selected-color-name");
    if (selected && selected.kind === "icon" && selected.multi) {
      if (label) label.textContent = `${selected.label} · Multi-colour`;
      swatchWrap.innerHTML = `<span class="field-note multi-note">This icon uses a fixed multi-colour palette. Select a text line to change its colour, or click the background to change all single-colour items.</span>`;
      requestAnimationFrame(() => slider?._updateSwatchSlider?.());
      return;
    }
    const currentId = selected ? (state.itemColors[selected.id] || state.colorId) : state.colorId;
    if (label) label.textContent = selected ? `${selected.label} · ${byId(C.colors, currentId).name}` : `${byId(C.colors, currentId).name} · All items`;
    // Keep the palette on one horizontal line. The reset action is only relevant
    // when an individual line/icon has a colour override.
    const hasItemOverride = !!(selected && state.itemColors[selected.id]);
    swatchWrap.innerHTML = C.colors.map((c) =>
      `<button type="button" class="swatch-btn${c.id === currentId ? " active" : ""}" data-color="${H.esc(c.id)}" style="background:${H.esc(c.hex)}" aria-label="${H.esc(c.name)}" aria-pressed="${c.id === currentId}" title="${H.esc(c.name)}"></button>`
    ).join("") + (hasItemOverride ? `<button type="button" class="color-reset-btn" data-color-reset>Apply to all</button>` : "") +
      (colorNoteName ? `<span class="color-name-sticky" role="status" aria-live="polite">${H.esc(colorNoteName)}</span>` : "");
    requestAnimationFrame(() => slider?._updateSwatchSlider?.());
    if (!swatchWrap.dataset.dismissBound) {
      swatchWrap.dataset.dismissBound = "1";
      const dismissColorNote = () => {
        colorNoteName = "";
        swatchWrap.querySelector(".color-name-sticky")?.remove();
      };
      swatchWrap.addEventListener("pointerleave", dismissColorNote);
      document.addEventListener("pointerdown", (event) => {
        if (!swatchWrap.contains(event.target)) dismissColorNote();
      });
    }
    swatchWrap.querySelectorAll("[data-color]").forEach((btn) => btn.addEventListener("click", () => {
      const pickedColor = byId(C.colors, btn.dataset.color);
      colorNoteName = pickedColor ? pickedColor.name : "";
      if (state.sel && curItems.some((it) => it.id === state.sel)) state.itemColors[state.sel] = btn.dataset.color;
      else { state.colorId = btn.dataset.color; state.itemColors = {}; }
      renderColorControls();
      renderPreview({ fit: false });
    }));
    swatchWrap.querySelector("[data-color-reset]")?.addEventListener("click", () => {
      state.colorId = currentId;
      state.itemColors = {};
      renderColorControls();
      renderPreview({ fit: false });
    });
  }

  function renderOptionButtons() {
    // Font buttons
    const fontWrap = $("font-grid");
    if (fontWrap) {
      // Hindi text: list the Hindi fonts first, so they are visible without scrolling
      const hindiText = hasHindi(state.text);
      const fontList = hindiText ? [...C.fonts].sort((a, b) => Number(!!b.hindi) - Number(!!a.hindi)) : C.fonts;
      fontWrap.scrollTop = 0;
      fontWrap.innerHTML = fontList
        .map(
          (f) =>
            `<button type="button" class="font-btn${f.id === state.fontId ? " active" : ""}" data-font="${H.esc(f.id)}" aria-pressed="${f.id === state.fontId}" style="font-family:'${H.esc(f.family)}',cursive" title="${H.esc(f.label)} (${H.esc(f.style)})">${H.esc(f.label)}</button>`
        )
        .join("");
      fontWrap.querySelectorAll("[data-font]").forEach((btn) =>
        btn.addEventListener("click", () => {
          state.fontId = btn.dataset.font;
          renderOptionButtons();
          applyAutoFit();
        })
      );
    }

    // Colour swatches: apply to selected line/icon, or all items when nothing is selected.
    renderColorControls();

    // Icon choices
    const iconWrap = $("icon-grid");
    if (iconWrap) {
      iconWrap.innerHTML = C.icons
        .map((ic) => {
          if (!ic.file) return `<button type="button" class="icon-btn${ic.id === state.iconId ? " active" : ""}" data-icon="" aria-pressed="${!state.iconId}" aria-label="No icon">None</button>`;
          const multi = !!iconMultiData(ic.file);
          const title = `${ic.name}${multi ? " (multi-colour)" : ""}`;
          return `<button type="button" class="icon-btn${ic.items > 1 ? " icon-wide" : ""}${multi ? " icon-multi" : ""}${ic.id === state.iconId ? " active" : ""}" data-icon="${H.esc(ic.id)}" aria-pressed="${ic.id === state.iconId}" aria-label="${H.esc(title)}" title="${H.esc(title)}"><img src="${H.esc(iconPreviewSrc(ic.file))}" alt="${H.esc(ic.name)}" /></button>`;
        })
        .join("");
      iconWrap.querySelectorAll("[data-icon]").forEach((btn) =>
        btn.addEventListener("click", () => {
          state.iconId = btn.dataset.icon;
          if (!state.iconId) delete state.layout.icon;
          if (state.iconId && iconIsMultiId(state.iconId)) delete state.itemColors.icon;
          renderOptionButtons();
          renderPreview();
        })
      );
    }

    // Add-ons (checkboxes)
    function renderAddons() {
      const box = $("addon-list");
      if (!box) return;
      box.innerHTML = P.addons
        .map(
          (a) => `<label class="addon-item">
            <input type="checkbox" data-addon="${H.esc(a.id)}"${state.addons.includes(a.id) ? " checked" : ""} />
            <span class="addon-text"><strong>${H.esc(a.label)}</strong><small>${H.esc(a.desc || "")}</small></span>
            <span class="addon-price" data-addon-price="${H.esc(a.id)}">${a.percent ? "+" + a.percent + "%" : "+" + H.rupees(a.extraPrice)}</span>
          </label>`
        )
        .join("");
      const note = $("addon-note");
      if (note) note.textContent = P.includedNote || "";
      box.querySelectorAll("input[data-addon]").forEach((cb) =>
        cb.addEventListener("change", () => {
          const a = P.addons.find((x) => x.id === cb.dataset.addon);
          if (cb.checked) {
            if (a.group) state.addons = state.addons.filter((sid) => P.addons.find((x) => x.id === sid)?.group !== a.group);
            state.addons.push(a.id);
          } else {
            state.addons = state.addons.filter((sid) => sid !== a.id);
          }
          renderAddons();
          renderPreview({ fit: false });
        })
      );
    }

    // Select inputs
    const bindSelect = (id, arr, prop) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = arr
        .map(
          (item) =>
            `<option value="${H.esc(item.id)}"${item.id === state[prop] ? " selected" : ""}>${H.esc(item.label)}${
              item.extraPrice > 0 ? ` (+${H.rupees(item.extraPrice)})` : ""
            }</option>`
        )
        .join("");
    };
    bindSelect("backboard-select", P.backboards, "backboardId");
    renderAddons();
  }

  /* ------------------------------------------------------------------------------------------
   * Factory export: SVG + DXF, real size in millimetres (1:1), two layers
   *   CUT  = acrylic cut line (Cut to Shape = one merged outer outline, or the rectangle)
   *   NEON = outline of the neon tube artwork (letters + icon), for drawing / tube bending
   * The shapes are traced from the same drawing the customer sees, at ~2200 px across.
   * ---------------------------------------------------------------------------------------- */
  function traceMask(px, W, H) {
    const val = (x, y) => px[(y * W + x) * 4 + 3] / 255;
    const adj = new Map();
    const link = (a, b) => {
      (adj.get(a) || adj.set(a, []).get(a)).push(b);
      (adj.get(b) || adj.set(b, []).get(b)).push(a);
    };
    const hid = (x, y) => (y * W + x) * 2; // edge (x,y)-(x+1,y)
    const vid = (x, y) => (y * W + x) * 2 + 1; // edge (x,y)-(x,y+1)
    for (let y = 0; y < H - 1; y++) {
      for (let x = 0; x < W - 1; x++) {
        const idx =
          (val(x, y) >= 0.5 ? 8 : 0) | (val(x + 1, y) >= 0.5 ? 4 : 0) | (val(x + 1, y + 1) >= 0.5 ? 2 : 0) | (val(x, y + 1) >= 0.5 ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const T = hid(x, y), B = hid(x, y + 1), L = vid(x, y), Rr = vid(x + 1, y);
        switch (idx) {
          case 1: case 14: link(L, B); break;
          case 2: case 13: link(B, Rr); break;
          case 3: case 12: link(L, Rr); break;
          case 4: case 11: link(T, Rr); break;
          case 5: link(T, Rr); link(L, B); break;
          case 6: case 9: link(T, B); break;
          case 7: case 8: link(T, L); break;
          case 10: link(T, L); link(B, Rr); break;
        }
      }
    }
    const point = (id) => {
      const i = id >> 1;
      const x = i % W;
      const y = (i / W) | 0;
      if (id & 1) {
        const a = val(x, y), b = val(x, y + 1);
        return [x, y + (0.5 - a) / (b - a)];
      }
      const a = val(x, y), b = val(x + 1, y);
      return [x + (0.5 - a) / (b - a), y];
    };
    const seen = new Set();
    const loops = [];
    adj.forEach((_, start) => {
      if (seen.has(start)) return;
      const pts = [];
      let prev = -1, cur = start, guard = 0;
      do {
        seen.add(cur);
        pts.push(point(cur));
        const nb = adj.get(cur);
        const nxt = nb[0] !== prev && !(nb[0] === prev) ? nb[0] : nb[1];
        prev = cur;
        cur = nxt === undefined ? start : nxt;
      } while (cur !== start && ++guard < 2000000);
      if (pts.length >= 4) loops.push(pts);
    });
    return loops;
  }

  function dpOpen(p, tol) {
    if (p.length < 3) return p;
    const keep = new Uint8Array(p.length);
    keep[0] = keep[p.length - 1] = 1;
    const st = [[0, p.length - 1]];
    while (st.length) {
      const [a, b] = st.pop();
      let md = 0, mi = -1;
      const [ax, ay] = p[a], [bx, by] = p[b];
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy) || 1e-9;
      for (let i = a + 1; i < b; i++) {
        const dist = Math.abs(dy * (p[i][0] - ax) - dx * (p[i][1] - ay)) / len;
        if (dist > md) { md = dist; mi = i; }
      }
      if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return p.filter((_, i) => keep[i]);
  }
  function simplifyClosed(p, tol) {
    if (p.length < 8) return p;
    let fi = 0, fd = 0;
    p.forEach((q, i) => {
      const dd = (q[0] - p[0][0]) ** 2 + (q[1] - p[0][1]) ** 2;
      if (dd > fd) { fd = dd; fi = i; }
    });
    const a = dpOpen(p.slice(0, fi + 1), tol);
    const b = dpOpen(p.slice(fi).concat([p[0]]), tol);
    return a.slice(0, -1).concat(b.slice(0, -1));
  }
  const loopArea = (p) => {
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      a += p[i][0] * q[1] - q[0] * p[i][1];
    }
    return Math.abs(a / 2);
  };

  function buildFactoryData() {
    const items = curItems;
    if (!items || !items.length || !curPpi) return null;
    const ppi = curPpi;
    const cut = state.backboardId === "cut";
    const vb = visualBounds(items);
    const R = 2200 / Math.max(vb.w, vb.h);
    const pad = 3;
    const MW = Math.ceil(vb.w * R) + 2 * pad;
    const MH = Math.ceil(vb.h * R) + 2 * pad;
    const mm = (v) => (v / R / ppi) * 25.4; // mask px -> mm
    const trace = (draw) => {
      const cv = document.createElement("canvas");
      cv.width = MW;
      cv.height = MH;
      const g = cv.getContext("2d", { willReadFrequently: true });
      g.setTransform(R, 0, 0, R, pad - vb.x * R, pad - vb.y * R);
      draw(g);
      const raw = traceMask(g.getImageData(0, 0, MW, MH).data, MW, MH);
      return raw
        .filter((l) => loopArea(l) > 6)
        .map((l) => simplifyClosed(l, 0.35).map(([x, y]) => [mm(x + 0.5 - pad), mm(y + 0.5 - pad)]));
    };
    const neonByItem = items.flatMap((it) => {
      if (it.kind === "icon" && it.multi && it.layers && it.layers.length) {
        return it.layers.map((layer, i) => ({
          id: `${it.id}-${i + 1}`,
          label: `${it.label} ${i + 1}`,
          color: layer.color,
          loops: trace((g) => {
            g.drawImage(layer.img, it.cx - it.w / 2, it.cy - it.h / 2, it.w, it.h);
          }),
        }));
      }
      return [{
        id: it.id,
        label: it.label,
        color: colorForItem(it, byId(C.colors, state.colorId)).hex,
        loops: trace((g) => {
          g.fillStyle = "#000";
          if (it.kind === "text") {
            paintTextSetup(g, it);
            fillLine(g, it, it.cx - it.w / 2 - it.offX, it.cy - it.h / 2 - it.offY);
          } else {
            g.drawImage(it.img, it.cx - it.w / 2, it.cy - it.h / 2, it.w, it.h);
          }
        }),
      }];
    });
    const neon = neonByItem.flatMap((entry) => entry.loops);
    let cutLoops;
    const wMm = mm(vb.w * R);
    const hMm = mm(vb.h * R);
    if (cut) {
      const toMm = (v) => ((v / ppi) * 25.4);
      cutLoops = mergedLoops(items, 2200).map((l) => l.map(([x, y]) => [toMm(x - vb.x), toMm(y - vb.y)]));
      if (!cutLoops.length) cutLoops = trace((g) => paintBody(g, items, "#000", 0)); // single line: tight cut
    } else {
      const r = Math.min(4, wMm / 4, hMm / 4);
      const loop = [];
      [[wMm - r, r, -90], [wMm - r, hMm - r, 0], [r, hMm - r, 90], [r, r, 180]].forEach(([cx, cy, a0]) => {
        for (let k = 0; k <= 8; k++) {
          const a = ((a0 + (k * 90) / 8) * Math.PI) / 180;
          loop.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
      });
      cutLoops = [loop];
    }
    return { wMm, hMm, neon, neonByItem, cut: cutLoops };
  }

  function factoryFileBase() {
    const t = (state.text || "sign").replace(/\s+/g, "-").replace(/[^\p{L}\p{M}\p{N}-]/gu, "").slice(0, 24) || "sign";
    return `neonix-${t}`;
  }
  function factoryNote() {
    const font = byId(C.fonts, state.fontId);
    const color = byId(C.colors, state.colorId);
    const icon = C.icons.find((i) => i.id === state.iconId);
    const iconMulti = iconIsMulti(icon);
    const perItem = Object.entries(state.itemColors)
      .filter(([id]) => !(id === "icon" && iconMulti))
      .map(([id, cid]) => `${id}: ${byId(C.colors, cid).name}`)
      .join(", ");
    return `${C.brand || "Neonix"} | text: ${(state.text || "").replace(/\s*\n\s*/g, " / ")} | font: ${font.label} | default colour: ${color.name}${perItem ? ` | item colours: ${perItem}` : ""} | icon: ${icon && icon.id ? `${icon.name}${iconMulti ? " (multi-colour)" : ""}` : "none"} | tube: ${byId(P.tubes, state.tubeId).label} | backing: ${byId(P.backboards, state.backboardId).label}, clear acrylic`;
  }
  const f2 = (n) => n.toFixed(2);

  // plain SVG (no comments, no editor namespaces) so older CorelDRAW versions can import it
  function svgFromFactory(f) {
    const one = (l, col, id) =>
      `<path id="${id}" d="M${l.map((p) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`).join(" L")} Z" fill="none" stroke="${col}" stroke-width="0.1" stroke-linejoin="round"/>`;
    const grp = (id, col, loops) => `<g id="${id}">\n${loops.map((l, i) => one(l, col, `${id}_${i + 1}`)).join("\n")}\n</g>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${f2(f.wMm)}mm" height="${f2(f.hMm)}mm" viewBox="0 0 ${f2(f.wMm)} ${f2(f.hMm)}">
${grp("CUT", "#ff0000", f.cut)}
${(f.neonByItem || []).map((entry, i) => grp(`NEON_${String(i + 1).padStart(2, "0")}_${entry.id}`, entry.color, entry.loops)).join("\n")}
</svg>
`;
  }

  // vector PDF, page = sign size, 1 unit = 1 pt (mm x 72 / 25.4); CorelDRAW imports this at real size
  function pdfFromFactory(f) {
    const k = 72 / 25.4;
    const W = f.wMm * k, H = f.hMm * k;
    const draw = (loops, rgb) =>
      `0.1 w 1 j ${rgb} RG\n` +
      loops.map((l) => l.map((p, i) => `${(p[0] * k).toFixed(2)} ${(H - p[1] * k).toFixed(2)} ${i ? "l" : "m"}`).join("\n") + "\nh S").join("\n") + "\n";
    const rgbHex = (hex) => {
      const h = String(hex || "#0000ff").replace("#", "");
      const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16) || 0x0000ff;
      return `${((n >> 16) & 255) / 255} ${(n >> 8 & 255) / 255} ${(n & 255) / 255}`;
    };
    const neonContent = (f.neonByItem || []).map((entry) => draw(entry.loops, rgbHex(entry.color))).join("");
    const content = draw(f.cut, "1 0 0") + neonContent;
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Contents 4 0 R /Resources << >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    ];
    let out = "%PDF-1.4\n% " + factoryNote().replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7E]+/g, "?") + "\n";
    const offs = [];
    objs.forEach((o, i) => {
      offs.push(out.length);
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return out;
  }

  const FACTORY_PDF_MAX_DATA_URL_CHARS = 1600000;
  function factoryPdfDataUrl() {
    try {
      const f = buildFactoryData();
      if (!f) return "";
      const bytes = new TextEncoder().encode(pdfFromFactory(f));
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      const url = `data:application/pdf;base64,${btoa(binary)}`;
      if (url.length > FACTORY_PDF_MAX_DATA_URL_CHARS) {
        console.warn("Factory PDF is larger than the attachment limit.");
        return "";
      }
      return url;
    } catch (err) {
      console.error("Factory PDF generation failed", err);
      return "";
    }
  }

  function dxfFromFactory(f) {
    const out = [];
    const add = (c, v) => out.push(String(c), String(v));
    add(0, "SECTION"); add(2, "HEADER"); add(9, "$ACADVER"); add(1, "AC1009"); add(999, factoryNote()); add(9, "$INSUNITS"); add(70, 4); add(0, "ENDSEC");
    add(0, "SECTION"); add(2, "TABLES"); add(0, "TABLE"); add(2, "LAYER"); add(70, 2);
    [["CUT", 1], ["NEON", 5]].forEach(([n, c]) => { add(0, "LAYER"); add(2, n); add(70, 0); add(62, c); add(6, "CONTINUOUS"); });
    add(0, "ENDTAB"); add(0, "ENDSEC");
    add(0, "SECTION"); add(2, "ENTITIES");
    const poly = (layer, loops) =>
      loops.forEach((l) => {
        add(0, "POLYLINE"); add(8, layer); add(66, 1); add(70, 1);
        l.forEach((p) => { add(0, "VERTEX"); add(8, layer); add(10, f2(p[0])); add(20, f2(f.hMm - p[1])); });
        add(0, "SEQEND"); add(8, layer);
      });
    poly("CUT", f.cut);
    poly("NEON", f.neon);
    add(0, "ENDSEC"); add(0, "EOF");
    return out.join("\r\n") + "\r\n";
  }

  function downloadText(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function exportFactory(kind) {
    const status = $("copy-status");
    const say = (t) => { if (status) { status.textContent = t; setTimeout(() => (status.textContent = ""), 4000); } };
    try {
      const f = buildFactoryData();
      if (!f) return say("Type some text first.");
      if (kind === "dxf") downloadText(`${factoryFileBase()}.dxf`, dxfFromFactory(f), "application/dxf");
      else if (kind === "pdf") downloadText(`${factoryFileBase()}.pdf`, pdfFromFactory(f), "application/pdf");
      else downloadText(`${factoryFileBase()}.svg`, svgFromFactory(f), "image/svg+xml");
      const neonLayers = (f.neonByItem || []).length;
      const layerText = kind === "dxf" ? "layers CUT + NEON" : `CUT + ${neonLayers} NEON layer${neonLayers === 1 ? "" : "s"}`;
      say(`${kind.toUpperCase()} downloaded (${Math.round(f.wMm)} × ${Math.round(f.hMm)} mm, ${layerText}).`);
    } catch (e) {
      console.error(e);
      say(e && e.name === "SecurityError" ? "Export is blocked by the browser for this file. Open the site from a web server or the live site." : "Export failed - please try again.");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("neon-text")) return;
    const noteClose = $("limit-note-close");
    if (noteClose) {
      noteClose.addEventListener("pointerdown", (e) => e.stopPropagation());
      noteClose.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        hideNote();
        noteClose.blur();
      });
    }
    loadFromQuery();
    if (!queryHasExplicitLayout) setAutoStretch();

    const textInput = $("neon-text");
    const noteInput = $("neon-note");
    const powerBtn = $("power-btn");
    const copyBtn = $("copy-link-btn");
    const statusEl = $("copy-status");

    $("designer-undo")?.addEventListener("click", () => stepHistory(-1));
    $("designer-redo")?.addEventListener("click", () => stepHistory(1));
    $("designer-save")?.addEventListener("click", saveDraft);
    $("designer-load")?.addEventListener("click", loadDraft);
    $("designer-png")?.addEventListener("click", downloadPreviewPng);

    // Capture the state before each user edit; pointer gestures are committed on pointerup.
    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#designer-undo,#designer-redo,#designer-save,#designer-load,#designer-png")) return;
      lastGestureSnapshot = stateSnapshot();
    }, true);
    document.addEventListener("pointerup", () => {
      if (lastGestureSnapshot) { pushHistory(); lastGestureSnapshot = null; scheduleRecoverySave(); }
    }, true);
    ["input", "change", "click"].forEach((type) => document.addEventListener(type, (e) => {
      if (e.target.closest("#designer-undo,#designer-redo,#designer-save,#designer-load,#designer-png")) return;
      if (type === "click" && !e.target.closest("button,[data-align],[data-gap],[data-reset-layout]")) return;
      setTimeout(() => { pushHistory(); scheduleRecoverySave(); }, 0);
    }, true));

    textInput.value = state.text;
    textInput.addEventListener("input", () => {
      const clamped = clampText(textInput.value);
      if (clamped !== textInput.value) {
        const pos = textInput.selectionStart;
        const over = textInput.value.length - clamped.length;
        textInput.value = clamped;
        try { textInput.setSelectionRange(Math.max(0, pos - over), Math.max(0, pos - over)); } catch (e) {}
        showNote(`Maximum ${MAX_LINE_CHARS} characters per line and ${MAX_LINES} lines.`);
      }
      const wasHindi = hasHindi(state.text);
      state.text = textInput.value;
      if (hasHindi(state.text) !== wasHindi) renderOptionButtons();
      autoPending = true;
      scheduleAutoFit(AUTO_FIT_DELAY);
      renderPreview();
    });
    textInput.addEventListener("blur", () => {
      if (autoPending || autoFitTimer) applyAutoFit();
    });
    textInput.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      // Let the textarea insert the newline first, then finish this edit immediately.
      setTimeout(() => {
        if (autoPending || autoFitTimer) applyAutoFit();
      }, 0);
    });

    noteInput?.addEventListener("input", () => {
      state.note = noteInput.value;
      renderPreview({ fit: false });
    });

    [
      ["backboard-select", "backboardId"],
    ].forEach(([elId, prop]) => {
      $(elId)?.addEventListener("change", (e) => {
        state[prop] = e.target.value;
        applyAutoFit();
      });
    });

    powerBtn?.addEventListener("click", () => {
      state.powerOn = !state.powerOn;
      renderPreview({ fit: false });
    });

    // Phone tool strip (light / zoom in / zoom out / fit) - same idea as Neon Mantra
    const setZoom = (z) => {
      state.zoom = Math.max(0.5, Math.min(1.6, z));
      renderPreview();
    };
    $("tool-light")?.addEventListener("click", () => {
      state.powerOn = !state.powerOn;
      renderPreview({ fit: false });
    });
    $("tool-zoom-in")?.addEventListener("click", () => setZoom((state.zoom || 1) + 0.15));
    $("tool-zoom-out")?.addEventListener("click", () => setZoom((state.zoom || 1) - 0.15));
    $("tool-fit")?.addEventListener("click", () => setZoom(1));

    // alignment / spacing / reset
    document.querySelectorAll("[data-align]").forEach((b) => b.addEventListener("click", () => setAlign(b.dataset.align)));
    document.querySelectorAll("[data-gap]").forEach((b) => b.addEventListener("click", () => bumpGap(parseInt(b.dataset.gap, 10))));
    document.querySelectorAll("[data-reset-layout]").forEach((b) => b.addEventListener("click", resetLayout));

    $("export-svg-btn")?.addEventListener("click", () => exportFactory("svg"));
    $("export-dxf-btn")?.addEventListener("click", () => exportFactory("dxf"));
    $("export-pdf-btn")?.addEventListener("click", () => exportFactory("pdf"));
    const buildCartItem = () => {
      const m = calcMetrics();
      const items = curItems && curItems.length ? curItems : layoutItems();
      const ppi = effPpi(m.size) || curPpi;
      const box = unionBox(items);
      const dims = box && ppi ? dimsFromBox(box, ppi, items) : { widthIn: 0, heightIn: 0, widthCm: 0, heightCm: 0 };
      applyAreaPricing(m, box && ppi ? dims : null);
      const font = byId(C.fonts, state.fontId);
      const color = byId(C.colors, state.colorId);
      const icon = state.iconId ? byId(C.icons, state.iconId) : null;
      const textPart = m.lines.filter((l) => l.trim()).join(" / ");
      const customText = [textPart || (icon ? icon.name : "Custom Sign"), font.label, icon && icon.id ? `+ ${icon.name}` : ""]
        .filter(Boolean)
        .join(" · ");
      const relUrl = (() => {
        try {
          const u = new URL(shareUrl());
          return (u.pathname.split("/").pop() || "custom-neon-sign.html") + u.search;
        } catch {
          return "custom-neon-sign.html";
        }
      })();
      const preview =
        window.NEONIX_CART && typeof window.NEONIX_CART.canvasPreviewDataUrl === "function"
          ? window.NEONIX_CART.canvasPreviewDataUrl($("sign-canvas"))
          : "";
      return {
        id: "custom-neon-" + (state.fontId || "design") + "-" + (state.sizeId || "small"),
        name: "Custom LED Neon Sign",
        price: Math.max(0, Math.round(m.price)),
        size: `${m.size.label} (${dims.widthIn}" × ${dims.heightIn}")`,
        color: color.name,
        customText,
        image: "images/logo-neon-og.jpg",
        url: relUrl,
        preview,
        factoryPdf: factoryPdfDataUrl(),
        qty: 1,
      };
    };
    $("designer-add-cart")?.addEventListener("click", () => {
      const item = buildCartItem();
      if (!item.price || !window.NEONIX_CART) return;
      window.NEONIX_CART.addItem(item);
      if (statusEl) statusEl.textContent = "Added your custom neon sign to cart.";
    });
    const buyCustomNow = () => {
      const item = buildCartItem();
      if (!item.price || !window.NEONIX_CART) return;
      window.NEONIX_CART.addItem(item);
      location.href = "checkout.html";
    };
    $("designer-buy-now")?.addEventListener("click", buyCustomNow);
    $("mobile-buy-btn")?.addEventListener("click", buyCustomNow);
    copyBtn?.addEventListener("click", async () => {
      const url = shareUrl();
      try {
        await navigator.clipboard.writeText(url);
        if (statusEl) statusEl.textContent = "Shareable design link copied to clipboard.";
      } catch {
        if (statusEl) statusEl.textContent = url;
      }
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderPreview(), 60);
    });
    document.fonts?.ready?.then(() => {
      clearFontMetricsCache();
      renderPreview();
    });
    bindEditor();
    renderOptionButtons();
    renderPreview();
    pushHistory();
    // Recover only after URL presets and controls have been initialized. Thereafter save
    // edits automatically so a tab/browser crash loses at most the debounce interval.
    const recovered = recoverAfterUnexpectedExit();
    autosaveReady = true;
    if (!recovered) {
      lastAutosaveSnapshot = "";
      scheduleRecoverySave();
    }
    window.addEventListener("pagehide", () => {
      clearTimeout(autosaveTimer);
      persistRecoveryDraft();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        clearTimeout(autosaveTimer);
        persistRecoveryDraft();
      }
    });
    window.tuneCutout = (strokeRatio, rimPx, rimAlpha, bodyAlpha) => {
      if (strokeRatio != null) cutoutTune.strokeRatio = strokeRatio;
      if (rimPx != null) cutoutTune.rimPx = rimPx;
      if (rimAlpha != null) cutoutTune.rimAlpha = rimAlpha;
      if (bodyAlpha != null) cutoutTune.bodyAlpha = bodyAlpha;
      renderPreview();
      return { ...cutoutTune };
    };
  });
})();
