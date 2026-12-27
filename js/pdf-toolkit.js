/**
 * onEline Phase 2 Final — Zero-Upload PDF & Photo Privacy Toolkit
 * Features:
 *  - Merge PDF: Lossless vector (pdf-lib) OR compressed raster, per-PDF rotate/reorder/delete, metadata scrub
 *  - Split PDF: Per-page rotate & delete thumbnails, range input, Lossless/Raster PDF extract, Split-to-ZIP
 *  - Print Sheet: 300 DPI 4x6 in or A4 Indian passport / 2x2 visa sheets with cut guides & optional watermark
 *  - Collage & Privacy: Single/1x2/2x1/2x2 layout, EXIF/GPS inspector, permanent black-box redaction, watermark
 */

const tabs = document.querySelectorAll(".toolkit-tab");
const dropzone = document.getElementById("tk-dropzone");
const fileInput = document.getElementById("tk-file-input");
const dropTitle = document.getElementById("tk-drop-title");
const dropSub = document.getElementById("tk-drop-sub");

const panels = {
  merge: document.getElementById("panel-merge"),
  split: document.getElementById("panel-split"),
  print: document.getElementById("panel-print"),
  collage: document.getElementById("panel-collage")
};

// Merge DOM
const mergeQueueEl = document.getElementById("merge-queue");
const mergeModeEl = document.getElementById("merge-mode");
const mergeDpiEl = document.getElementById("merge-dpi");
const mergeNameEl = document.getElementById("merge-name");
const mergeScrubEl = document.getElementById("merge-scrub-meta");
const btnMergeClear = document.getElementById("btn-merge-clear");
const btnMergeRun = document.getElementById("btn-merge-run");

// Split DOM
const splitRangesEl = document.getElementById("split-ranges");
const splitModeEl = document.getElementById("split-mode");
const splitZipDpiEl = document.getElementById("split-zip-dpi");
const splitScrubEl = document.getElementById("split-scrub-meta");
const splitPagesEl = document.getElementById("split-pages");
const btnSplitAll = document.getElementById("btn-split-all");
const btnSplitNone = document.getElementById("btn-split-none");
const btnSplitExtract = document.getElementById("btn-split-extract");
const btnSplitZip = document.getElementById("btn-split-zip");

// Print Sheet DOM
const printPaperEl = document.getElementById("print-paper");
const printCopiesEl = document.getElementById("print-copies");
const printSizeEl = document.getElementById("print-size");
const printGuidesEl = document.getElementById("print-guides");
const btnPrintJpg = document.getElementById("btn-print-jpg");
const btnPrintPdf = document.getElementById("btn-print-pdf");

// Collage & Privacy DOM
const collageLayoutEl = document.getElementById("collage-layout");
const collageGapEl = document.getElementById("collage-gap");
const btnRedactToggle = document.getElementById("btn-redact-toggle");
const btnRedactUndo = document.getElementById("btn-redact-undo");
const btnRedactClear = document.getElementById("btn-redact-clear");
const redactHintEl = document.getElementById("redact-hint");
const exifSummaryEl = document.getElementById("exif-summary");
const btnCollageJpg = document.getElementById("btn-collage-jpg");
const btnCollagePdf = document.getElementById("btn-collage-pdf");

// Watermark DOM
const wmEnableEl = document.getElementById("wm-enable");
const wmTextEl = document.getElementById("wm-text");
const wmPosEl = document.getElementById("wm-pos");
const wmOpacityEl = document.getElementById("wm-opacity");
const wmOpacityValEl = document.getElementById("wm-opacity-val");

// Preview DOM
const statusEl = document.getElementById("tk-status");
const badgeEl = document.getElementById("tk-badge");
const emptyEl = document.getElementById("tk-empty");
const canvas = document.getElementById("tk-canvas");
const ctx = canvas.getContext("2d");
const statCount = document.getElementById("tk-stat-count");
const statSize = document.getElementById("tk-stat-size");

// State
let activeTool = "merge";
let mergeFiles = [];      // [{ name, size, bytes, rotate }]
let splitDoc = null;
let splitBytes = null;
let splitFileName = "document";
let splitPages = [];      // [{ pageNum, thumbUrl, selected, rotate, deleted }]
let photoItems = [];      // [{ name, size, img, exif }]

// Redaction state (coords in canvas pixel space)
let redactMode = false;
let redactBoxes = [];     // [{ x, y, w, h }]
let redactStart = null;
let redactCurrent = null;

function fmtSize(bytes) {
  if (!bytes) return "—";
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function setStatus(msg, kind = "") {
  statusEl.textContent = msg;
  statusEl.className = `status-bar ${kind}`.trim();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- On-demand loaders (pdf.js & pdf-lib are bundled in /vendor) ---------- */

let pdfJsLoading = null;

function loadPdfJsFromCdn() {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      resolve(window.pdfjsLib);
    };
    s.onerror = () => reject(new Error("Could not load the PDF engine. Please check your connection and try again."));
    document.head.appendChild(s);
  });
}

// Primary: pdf.js bundled with the site (/vendor/pdfjs). Fallback: cdnjs (very old browsers only).
function ensurePdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfJsLoading) return pdfJsLoading;

  pdfJsLoading = new Promise((resolve, reject) => {
    const supportsModules = "noModule" in HTMLScriptElement.prototype;
    if (!supportsModules) { loadPdfJsFromCdn().then(resolve, reject); return; }

    let settled = false;
    const finish = (fn) => { if (settled) return; settled = true; clearTimeout(timer); fn(); };
    const onReady = () => finish(() => resolve(window.pdfjsLib));
    const onFail = () => finish(() => loadPdfJsFromCdn().then(resolve, reject));
    const timer = setTimeout(onFail, 15000);
    window.addEventListener("oneline-pdfjs-ready", onReady, { once: true });
    window.addEventListener("oneline-pdfjs-failed", onFail, { once: true });

    const s = document.createElement("script");
    s.type = "module";
    s.textContent =
      'import("/vendor/pdfjs/pdf.min.mjs").then(function (m) {' +
      ' m.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";' +
      ' window.pdfjsLib = m; window.dispatchEvent(new Event("oneline-pdfjs-ready"));' +
      '}).catch(function () { window.dispatchEvent(new Event("oneline-pdfjs-failed")); });';
    document.head.appendChild(s);
  }).catch((err) => { pdfJsLoading = null; throw err; });

  return pdfJsLoading;
}

// Primary: pdf-lib bundled with the site (/vendor/pdf-lib). Fallback: cdnjs.
function ensurePdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  const load = (src) => new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve(window.PDFLib);
    s.onerror = () => reject(new Error("load failed"));
    document.head.appendChild(s);
  });
  return load("/vendor/pdf-lib/pdf-lib.min.js").catch(() =>
    load("https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js")
  ).catch(() => { throw new Error("Could not load the lossless PDF engine (pdf-lib)."); });
}

/* ---------- Pure JS CRC32 + STORE ZIP Writer (Zero Dependencies) ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(entries) {
  // entries: [{ name: string, bytes: Uint8Array }]
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const e of entries) {
    const nameBytes = enc.encode(e.name);
    const data = e.bytes;
    const crc = crc32(data);

    const lh = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(lh.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, 0, true);
    ldv.setUint16(8, 0, true); // STORE
    ldv.setUint16(10, 0, true);
    ldv.setUint16(12, 0x21, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, data.length, true);
    ldv.setUint32(22, data.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(ch.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0x21, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, data.length, true);
    cdv.setUint32(24, data.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    localParts.push(lh, data);
    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.length;

  const end = new Uint8Array(22);
  const edv = new DataView(end.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, entries.length, true);
  edv.setUint16(10, entries.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalLen = offset + centralSize + 22;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of [...localParts, ...centralParts, end]) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

/* ---------- JPEG DPI Patch + Watermark Stamp + PDF Builder ---------- */

function patchJpegDpi(jpegBytes, dpi) {
  if (jpegBytes.length < 20 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return jpegBytes;
  if (jpegBytes[2] === 0xff && jpegBytes[3] === 0xe0 &&
      jpegBytes[6] === 0x4a && jpegBytes[7] === 0x46 && jpegBytes[8] === 0x49 && jpegBytes[9] === 0x46) {
    const out = new Uint8Array(jpegBytes);
    out[13] = 1;
    out[14] = (dpi >> 8) & 0xff;
    out[15] = dpi & 0xff;
    out[16] = (dpi >> 8) & 0xff;
    out[17] = dpi & 0xff;
    return out;
  }
  return jpegBytes;
}

function canvasToJpegBytes(c, quality = 0.9, dpi = 300) {
  return new Promise((resolve) => {
    c.toBlob(async (blob) => {
      const buf = new Uint8Array(await blob.arrayBuffer());
      resolve(patchJpegDpi(buf, dpi));
    }, "image/jpeg", quality);
  });
}

function applyWatermark(targetCtx, w, h) {
  if (!wmEnableEl.checked) return;
  const text = (wmTextEl.value || "").trim();
  if (!text) return;
  const alpha = Math.max(0.08, Math.min(0.85, (Number(wmOpacityEl.value) || 28) / 100));
  const pos = wmPosEl.value;

  targetCtx.save();
  targetCtx.fillStyle = `rgba(220, 38, 38, ${alpha})`;
  targetCtx.textAlign = "center";
  targetCtx.textBaseline = "middle";

  if (pos === "corner") {
    const fs = Math.max(16, Math.round(Math.min(w, h) * 0.036));
    targetCtx.font = `bold ${fs}px system-ui, sans-serif`;
    targetCtx.textAlign = "right";
    targetCtx.fillText(text, w - 24, h - 24);
  } else if (pos === "tile") {
    const fs = Math.max(18, Math.round(Math.min(w, h) * 0.038));
    targetCtx.font = `bold ${fs}px system-ui, sans-serif`;
    const stepX = Math.max(220, Math.round(w * 0.42));
    const stepY = Math.max(160, Math.round(h * 0.28));
    for (let y = -h * 0.2; y < h * 1.2; y += stepY) {
      for (let x = -w * 0.2; x < w * 1.2; x += stepX) {
        targetCtx.save();
        targetCtx.translate(x, y);
        targetCtx.rotate(-0.42);
        targetCtx.fillText(text, 0, 0);
        targetCtx.restore();
      }
    }
  } else {
    const fs = Math.max(26, Math.round(Math.min(w, h) * 0.068));
    targetCtx.font = `bold ${fs}px system-ui, sans-serif`;
    targetCtx.translate(w / 2, h / 2);
    targetCtx.rotate(-0.45);
    targetCtx.fillText(text, 0, 0, Math.hypot(w, h) * 0.85);
  }
  targetCtx.restore();
}

function buildPdfFromJpegs(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0];

  const pushStr = (s) => { const b = enc.encode(s); chunks.push(b); offset += b.length; };
  const pushBytes = (b) => { chunks.push(b); offset += b.length; };

  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets.push(offset);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  offsets.push(offset);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((pg, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;
    const ptW = Math.round(pg.width * 0.75);
    const ptH = Math.round(pg.height * 0.75);
    const stream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;

    offsets.push(offset);
    pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
    offsets.push(offset);
    pushStr(`${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
    offsets.push(offset);
    pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`);
    pushBytes(pg.bytes);
    pushStr("\nendstream\nendobj\n");
  });

  const xrefPos = offset;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

function scrubPdfLibMetadata(doc) {
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setProducer("");
  doc.setCreator("");
}

function inspectJpegExif(bytes) {
  const info = { hasExif: false, hasGps: false };
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return info;
  let pos = 2;
  while (pos + 4 < bytes.length) {
    if (bytes[pos] !== 0xff) break;
    const marker = bytes[pos + 1];
    const len = (bytes[pos + 2] << 8) | bytes[pos + 3];
    if (marker === 0xe1 && pos + 10 < bytes.length) {
      const hdr = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
      if (hdr === "Exif") {
        info.hasExif = true;
        const seg = bytes.slice(pos + 4, Math.min(bytes.length, pos + 2 + len));
        if (String.fromCharCode(...seg).includes("GPS")) info.hasGps = true;
      }
    }
    if (len < 2) break;
    pos += 2 + len;
  }
  return info;
}

function loadImg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not decode image.")); };
    img.src = url;
  });
}

function drawRotatedPageToCanvas(page, scale, deg) {
  const baseVp = page.getViewport({ scale });
  const rot = (deg % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const c = document.createElement("canvas");
  c.width = Math.round(swap ? baseVp.height : baseVp.width);
  c.height = Math.round(swap ? baseVp.width : baseVp.height);
  const cx = c.getContext("2d");
  cx.fillStyle = "#ffffff";
  cx.fillRect(0, 0, c.width, c.height);

  const tmp = document.createElement("canvas");
  tmp.width = Math.round(baseVp.width);
  tmp.height = Math.round(baseVp.height);
  const tctx = tmp.getContext("2d");
  tctx.fillStyle = "#ffffff";
  tctx.fillRect(0, 0, tmp.width, tmp.height);

  return page.render({ canvasContext: tctx, viewport: baseVp }).promise.then(() => {
    cx.save();
    cx.translate(c.width / 2, c.height / 2);
    cx.rotate((rot * Math.PI) / 180);
    cx.drawImage(tmp, -tmp.width / 2, -tmp.height / 2);
    cx.restore();
    return c;
  });
}

/* ---------- Tab Switching ---------- */

function switchTool(tool) {
  activeTool = tool;
  if (redactMode && tool !== "collage") {
    redactMode = false;
    canvas.classList.remove("redact-mode");
    btnRedactToggle.classList.remove("active");
  }
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.tool === tool));
  Object.keys(panels).forEach((k) => { panels[k].hidden = k !== tool; });

  if (tool === "merge") {
    fileInput.accept = ".pdf,application/pdf";
    fileInput.multiple = true;
    dropTitle.textContent = "Tap or drop PDF files to merge";
    dropSub.textContent = "Lossless vector (pdf-lib) or compressed raster • reorder & rotate";
    badgeEl.textContent = "Merge PDF";
  } else if (tool === "split") {
    fileInput.accept = ".pdf,application/pdf";
    fileInput.multiple = false;
    dropTitle.textContent = "Tap or drop a PDF to split / extract pages";
    dropSub.textContent = "Rotate 90°, delete, extract PDF, or Split All to ZIP";
    badgeEl.textContent = "Split PDF";
  } else if (tool === "print") {
    fileInput.accept = "image/*";
    fileInput.multiple = false;
    dropTitle.textContent = "Tap or drop a passport photo (3.5×4.5 cm)";
    dropSub.textContent = "Generates a 300 DPI 4×6 in or A4 print sheet locally";
    badgeEl.textContent = "Print Sheet";
  } else {
    fileInput.accept = "image/*";
    fileInput.multiple = true;
    dropTitle.textContent = "Tap or drop 1–4 photos for Collage / Redact / EXIF Strip";
    dropSub.textContent = "Permanent black-box redaction, KYC watermark & EXIF removal";
    badgeEl.textContent = "Collage & Privacy";
  }
}

/* ---------- Merge PDF ---------- */

function renderMergeQueue() {
  mergeQueueEl.innerHTML = "";
  mergeFiles.forEach((f, idx) => {
    const row = document.createElement("div");
    row.className = "queue-row";
    row.innerHTML = `
      <div class="queue-meta">
        <div class="queue-thumb">PDF</div>
        <div>
          <div class="queue-name">${idx + 1}. ${f.name}</div>
          <div class="queue-sub">${fmtSize(f.size)}${f.rotate ? ` • Rotated ${f.rotate}°` : ""}</div>
        </div>
      </div>
      <div class="queue-actions">
        <button type="button" class="btn-glass btn-sm" data-act="rot" data-i="${idx}" title="Rotate 90°">↻</button>
        <button type="button" class="btn-glass btn-sm" data-act="up" data-i="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="btn-glass btn-sm" data-act="dn" data-i="${idx}" ${idx === mergeFiles.length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" class="btn-glass btn-sm" data-act="rm" data-i="${idx}">✕</button>
      </div>
    `;
    mergeQueueEl.appendChild(row);
  });

  mergeQueueEl.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", () => {
      const i = Number(b.dataset.i);
      const act = b.dataset.act;
      if (act === "rot") mergeFiles[i].rotate = ((mergeFiles[i].rotate || 0) + 90) % 360;
      else if (act === "up" && i > 0) [mergeFiles[i - 1], mergeFiles[i]] = [mergeFiles[i], mergeFiles[i - 1]];
      else if (act === "dn" && i < mergeFiles.length - 1) [mergeFiles[i + 1], mergeFiles[i]] = [mergeFiles[i], mergeFiles[i + 1]];
      else if (act === "rm") mergeFiles.splice(i, 1);
      renderMergeQueue();
      btnMergeRun.disabled = mergeFiles.length < 2;
    });
  });
  btnMergeRun.disabled = mergeFiles.length < 2;
}

async function runMerge() {
  if (mergeFiles.length < 2) return;
  btnMergeRun.disabled = true;
  const outName = (mergeNameEl.value.trim() || "oneline_merged").replace(/\.pdf$/i, "") + ".pdf";
  const isLossless = mergeModeEl.value === "lossless";

  try {
    if (isLossless) {
      setStatus("Loading lossless pdf-lib engine...", "");
      const { PDFDocument, degrees } = await ensurePdfLib();
      const merged = await PDFDocument.create();
      let pageCount = 0;

      for (const item of mergeFiles) {
        setStatus(`Merging ${item.name} losslessly...`, "");
        const srcDoc = await PDFDocument.load(item.bytes, { ignoreEncryption: false });
        const copied = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((pg) => {
          if (item.rotate) {
            const cur = pg.getRotation().angle || 0;
            pg.setRotation(degrees((cur + item.rotate) % 360));
          }
          merged.addPage(pg);
          pageCount++;
        });
      }

      if (mergeScrubEl.checked) scrubPdfLibMetadata(merged);
      const pdfBytes = await merged.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      downloadBlob(blob, outName);

      statCount.textContent = `${pageCount} pages`;
      statSize.textContent = fmtSize(blob.size);
      setStatus(`Losslessly merged ${mergeFiles.length} PDFs (${pageCount} pages)${mergeScrubEl.checked ? " with metadata scrubbed" : ""}.`, "ok");
    } else {
      setStatus("Loading local PDF renderer...", "");
      const pdfjs = await ensurePdfJs();
      const scale = Number(mergeDpiEl.value) || 1.5;
      const pages = [];

      for (const item of mergeFiles) {
        const doc = await pdfjs.getDocument({ data: item.bytes.slice(0) }).promise;
        for (let p = 1; p <= doc.numPages; p++) {
          setStatus(`Rasterizing ${item.name} (page ${p}/${doc.numPages})...`, "");
          const page = await doc.getPage(p);
          const c = await drawRotatedPageToCanvas(page, scale, item.rotate || 0);
          applyWatermark(c.getContext("2d"), c.width, c.height);

          if (pages.length === 0) {
            canvas.width = c.width;
            canvas.height = c.height;
            ctx.drawImage(c, 0, 0);
            emptyEl.hidden = true;
            canvas.hidden = false;
          }
          pages.push({ bytes: await canvasToJpegBytes(c, 0.88, Math.round(scale * 100)), width: c.width, height: c.height });
        }
      }

      const blob = new Blob([buildPdfFromJpegs(pages)], { type: "application/pdf" });
      downloadBlob(blob, outName);
      statCount.textContent = `${pages.length} pages`;
      statSize.textContent = fmtSize(blob.size);
      setStatus(`Merged & compressed ${mergeFiles.length} PDFs (${pages.length} pages) into ${outName} (${fmtSize(blob.size)}).`, "ok");
    }
  } catch (err) {
    setStatus(`Error: ${err.message}. Password-protected PDFs must be unlocked first.`, "warn");
  } finally {
    btnMergeRun.disabled = mergeFiles.length < 2;
  }
}

/* ---------- Split / Extract / Rotate / Split-to-ZIP ---------- */

function renderSplitGrid() {
  splitPagesEl.innerHTML = "";
  splitPages.forEach((pg, idx) => {
    if (pg.deleted) return;
    const card = document.createElement("div");
    card.className = `page-card${pg.selected ? " selected" : ""}`;
    card.innerHTML = `
      <img src="${pg.thumbUrl}" alt="Page ${pg.pageNum}" style="transform:rotate(${pg.rotate}deg);transition:transform 0.15s;" />
      <div class="page-card-head">
        <span>Pg ${pg.pageNum}</span>
        <div class="page-card-btns">
          <button type="button" class="page-mini-btn" data-act="rot" data-idx="${idx}" title="Rotate 90°">↻</button>
          <button type="button" class="page-mini-btn" data-act="del" data-idx="${idx}" title="Remove page">✕</button>
        </div>
      </div>
    `;
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      pg.selected = !pg.selected;
      renderSplitGrid();
      updateSplitButtons();
    });
    card.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (b.dataset.act === "rot") pg.rotate = (pg.rotate + 90) % 360;
        else if (b.dataset.act === "del") { pg.deleted = true; pg.selected = false; }
        renderSplitGrid();
        updateSplitButtons();
      });
    });
    splitPagesEl.appendChild(card);
  });
}

async function loadSplitPdf(file) {
  splitFileName = file.name.replace(/\.[^.]+$/, "");
  splitBytes = new Uint8Array(await file.arrayBuffer());
  splitPages = [];
  splitPagesEl.innerHTML = "";
  setStatus("Rendering PDF page thumbnails locally...", "");

  try {
    const pdfjs = await ensurePdfJs();
    splitDoc = await pdfjs.getDocument({ data: splitBytes.slice(0) }).promise;
    for (let p = 1; p <= splitDoc.numPages; p++) {
      const page = await splitDoc.getPage(p);
      const vp = page.getViewport({ scale: 0.42 });
      const tc = document.createElement("canvas");
      tc.width = Math.round(vp.width);
      tc.height = Math.round(vp.height);
      await page.render({ canvasContext: tc.getContext("2d"), viewport: vp }).promise;
      splitPages.push({
        pageNum: p,
        thumbUrl: tc.toDataURL("image/jpeg", 0.7),
        selected: true,
        rotate: 0,
        deleted: false
      });
    }
    renderSplitGrid();
    updateSplitButtons();
    setStatus(`Loaded ${splitDoc.numPages} page(s). Rotate, delete, or click cards to extract.`, "ok");
  } catch (err) {
    setStatus(`Error: ${err.message}. Check that the PDF is not password-protected.`, "warn");
  }
}

function getSelectedSplitPages() {
  const txt = (splitRangesEl.value || "").trim();
  const active = splitPages.filter((p) => !p.deleted);
  if (!txt) return active.filter((p) => p.selected);
  const nums = new Set();
  txt.split(",").forEach((part) => {
    const t = part.trim();
    if (!t) return;
    if (t.includes("-")) {
      const [a, b] = t.split("-").map(Number);
      if (a && b) {
        for (let i = Math.max(1, Math.min(a, b)); i <= Math.min(splitDoc.numPages, Math.max(a, b)); i++) nums.add(i);
      }
    } else {
      const n = Number(t);
      if (n >= 1 && n <= splitDoc.numPages) nums.add(n);
    }
  });
  return active.filter((p) => nums.has(p.pageNum));
}

function updateSplitButtons() {
  const hasDoc = Boolean(splitDoc);
  btnSplitExtract.disabled = !hasDoc;
  btnSplitZip.disabled = !hasDoc;
}

async function runSplitExtract() {
  if (!splitDoc) return;
  const targets = getSelectedSplitPages();
  if (!targets.length) { setStatus("Select at least one page to extract.", "warn"); return; }

  try {
    if (splitModeEl.value === "lossless") {
      setStatus("Extracting pages losslessly (pdf-lib)...", "");
      const { PDFDocument, degrees } = await ensurePdfLib();
      const srcDoc = await PDFDocument.load(splitBytes);
      const outDoc = await PDFDocument.create();
      const indices = targets.map((t) => t.pageNum - 1);
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((pg, i) => {
        if (targets[i].rotate) {
          const cur = pg.getRotation().angle || 0;
          pg.setRotation(degrees((cur + targets[i].rotate) % 360));
        }
        outDoc.addPage(pg);
      });
      if (splitScrubEl.checked) scrubPdfLibMetadata(outDoc);
      const blob = new Blob([await outDoc.save()], { type: "application/pdf" });
      downloadBlob(blob, `${splitFileName}_extracted.pdf`);
      statCount.textContent = `${targets.length} pages`;
      statSize.textContent = fmtSize(blob.size);
      setStatus(`Extracted ${targets.length} lossless page(s)${splitScrubEl.checked ? " with metadata scrubbed" : ""}.`, "ok");
    } else {
      const pages = [];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        setStatus(`Rendering page ${t.pageNum} (${i + 1}/${targets.length})...`, "");
        const page = await splitDoc.getPage(t.pageNum);
        const c = await drawRotatedPageToCanvas(page, 1.5, t.rotate);
        applyWatermark(c.getContext("2d"), c.width, c.height);
        if (i === 0) {
          canvas.width = c.width;
          canvas.height = c.height;
          ctx.drawImage(c, 0, 0);
          emptyEl.hidden = true;
          canvas.hidden = false;
        }
        pages.push({ bytes: await canvasToJpegBytes(c, 0.9, 150), width: c.width, height: c.height });
      }
      const blob = new Blob([buildPdfFromJpegs(pages)], { type: "application/pdf" });
      downloadBlob(blob, `${splitFileName}_extracted.pdf`);
      statCount.textContent = `${pages.length} pages`;
      statSize.textContent = fmtSize(blob.size);
      setStatus(`Extracted ${pages.length} page(s) into PDF (${fmtSize(blob.size)}).`, "ok");
    }
  } catch (err) {
    setStatus(`Error: ${err.message}`, "warn");
  }
}

async function runSplitToZip() {
  if (!splitDoc) return;
  const targets = getSelectedSplitPages();
  if (!targets.length) { setStatus("Select at least one page for ZIP export.", "warn"); return; }

  const scale = Number(splitZipDpiEl.value) || 1.6;
  const entries = [];
  btnSplitZip.disabled = true;

  try {
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      setStatus(`Packing page ${t.pageNum} (${i + 1}/${targets.length}) into ZIP...`, "");
      const page = await splitDoc.getPage(t.pageNum);
      const c = await drawRotatedPageToCanvas(page, scale, t.rotate);
      applyWatermark(c.getContext("2d"), c.width, c.height);
      if (i === 0) {
        canvas.width = c.width;
        canvas.height = c.height;
        ctx.drawImage(c, 0, 0);
        emptyEl.hidden = true;
        canvas.hidden = false;
      }
      const jpgBytes = await canvasToJpegBytes(c, 0.9, Math.round(scale * 100));
      entries.push({
        name: `${splitFileName}_page_${String(t.pageNum).padStart(2, "0")}.jpg`,
        bytes: jpgBytes
      });
    }
    const zipBytes = buildZipStore(entries);
    const blob = new Blob([zipBytes], { type: "application/zip" });
    downloadBlob(blob, `${splitFileName}_pages.zip`);
    statCount.textContent = `${entries.length} JPGs`;
    statSize.textContent = fmtSize(blob.size);
    setStatus(`Downloaded ${entries.length} page(s) inside ${splitFileName}_pages.zip (${fmtSize(blob.size)}).`, "ok");
  } catch (err) {
    setStatus(`Error: ${err.message}`, "warn");
  } finally {
    btnSplitZip.disabled = false;
  }
}

/* ---------- Passport Photo Print Sheet (300 DPI) ---------- */

function renderPrintSheet() {
  const img = photoItems[0]?.img;
  if (!img) return;

  const paper = printPaperEl.value;
  const dpi = 300;
  const sheetW = paper === "a4" ? Math.round((210 / 25.4) * dpi) : Math.round(4 * dpi);
  const sheetH = paper === "a4" ? Math.round((297 / 25.4) * dpi) : Math.round(6 * dpi);
  const spec = printSizeEl.value;
  const photoW = spec === "2x2" ? Math.round(2 * dpi) : Math.round((3.5 / 2.54) * dpi);
  const photoH = spec === "2x2" ? Math.round(2 * dpi) : Math.round((4.5 / 2.54) * dpi);

  const gap = Math.round(0.16 * dpi);
  const cols = Math.max(1, Math.floor((sheetW - gap) / (photoW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - gap) / (photoH + gap)));
  const maxSlots = cols * rows;
  const copies = Math.max(1, Math.min(maxSlots, Number(printCopiesEl.value) || 6));

  const startX = Math.round((sheetW - (cols * photoW + (cols - 1) * gap)) / 2);
  const startY = Math.round((sheetH - (rows * photoH + (rows - 1) * gap)) / 2);

  canvas.width = sheetW;
  canvas.height = sheetH;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sheetW, sheetH);

  const drawGuides = printGuidesEl.value === "hairline";
  for (let i = 0; i < copies; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = startX + c * (photoW + gap);
    const y = startY + r * (photoH + gap);
    const scale = Math.max(photoW / img.width, photoH / img.height);
    const sw = photoW / scale;
    const sh = photoH / scale;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, photoW, photoH);
    if (drawGuides) {
      ctx.strokeStyle = "rgba(100, 116, 139, 0.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, photoW, photoH);
    }
  }
  applyWatermark(ctx, sheetW, sheetH);

  emptyEl.hidden = true;
  canvas.hidden = false;
  btnPrintJpg.disabled = false;
  btnPrintPdf.disabled = false;
  statCount.textContent = `${copies} / ${maxSlots} slots`;
  statSize.textContent = `${paper.toUpperCase()} 300 DPI`;
  setStatus(`Generated ${copies} passport photo copies on a ${paper.toUpperCase()} 300 DPI sheet.`, "ok");
}

/* ---------- Collage, EXIF Stripper, Redaction & Watermark ---------- */

function drawCollageBase(targetCtx, targetCanvas) {
  if (!photoItems.length) return 0;
  const layout = collageLayoutEl.value;
  const gap = Math.max(0, Math.min(80, Number(collageGapEl.value) || 0));

  if (layout === "single") {
    const img = photoItems[0].img;
    targetCanvas.width = img.width;
    targetCanvas.height = img.height;
    targetCtx.fillStyle = "#ffffff";
    targetCtx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    targetCtx.drawImage(img, 0, 0);
    return 1;
  }

  let cols = 2, rows = 1;
  if (layout === "1x2") { cols = 1; rows = 2; }
  else if (layout === "2x2") { cols = 2; rows = 2; }

  const cellW = 720;
  const cellH = layout === "2x1" ? 540 : 520;
  targetCanvas.width = cols * cellW + (cols + 1) * gap;
  targetCanvas.height = rows * cellH + (rows + 1) * gap;
  targetCtx.fillStyle = "#ffffff";
  targetCtx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

  const count = Math.min(photoItems.length, cols * rows);
  for (let i = 0; i < count; i++) {
    const img = photoItems[i].img;
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = gap + c * (cellW + gap);
    const y = gap + r * (cellH + gap);
    const scale = Math.min(cellW / img.width, cellH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    targetCtx.drawImage(img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
  }
  return count;
}

function renderCollageAndExif() {
  if (!photoItems.length) return;
  const count = drawCollageBase(ctx, canvas);

  // Bake permanent black-box redactions directly into pixels
  ctx.fillStyle = "#000000";
  redactBoxes.forEach((b) => ctx.fillRect(b.x, b.y, b.w, b.h));
  if (redactCurrent) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.fillRect(redactCurrent.x, redactCurrent.y, redactCurrent.w, redactCurrent.h);
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 2;
    ctx.strokeRect(redactCurrent.x, redactCurrent.y, redactCurrent.w, redactCurrent.h);
  }

  applyWatermark(ctx, canvas.width, canvas.height);

  exifSummaryEl.hidden = false;
  exifSummaryEl.innerHTML = photoItems.slice(0, 4).map((p) => `
    <div class="exif-item">
      <span>${p.name}</span>
      <strong>${p.img.width}&times;${p.img.height} • EXIF: ${p.exif.hasExif ? "Found" : "None"} • GPS: ${p.exif.hasGps ? "Present" : "Clean"}</strong>
    </div>
  `).join("");

  emptyEl.hidden = true;
  canvas.hidden = false;
  btnCollageJpg.disabled = false;
  btnCollagePdf.disabled = false;
  btnRedactToggle.disabled = false;
  btnRedactUndo.disabled = redactBoxes.length === 0;
  btnRedactClear.disabled = redactBoxes.length === 0;
  statCount.textContent = `${count} photo(s)`;
  statSize.textContent = redactBoxes.length ? `${redactBoxes.length} redacted` : "EXIF-free";
}

function getCanvasPt(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (!redactMode || activeTool !== "collage" || !photoItems.length) return;
  redactStart = getCanvasPt(e);
  redactCurrent = { x: redactStart.x, y: redactStart.y, w: 0, h: 0 };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!redactMode || !redactStart) return;
  const pt = getCanvasPt(e);
  redactCurrent = {
    x: Math.min(redactStart.x, pt.x),
    y: Math.min(redactStart.y, pt.y),
    w: Math.abs(pt.x - redactStart.x),
    h: Math.abs(pt.y - redactStart.y)
  };
  renderCollageAndExif();
});

canvas.addEventListener("pointerup", () => {
  if (!redactMode || !redactStart) return;
  if (redactCurrent && redactCurrent.w > 6 && redactCurrent.h > 6) {
    redactBoxes.push({ ...redactCurrent });
  }
  redactStart = null;
  redactCurrent = null;
  renderCollageAndExif();
  setStatus(`Added redaction box (${redactBoxes.length} total). Baked into pixels on export.`, "ok");
});

/* ---------- File Handler ---------- */

async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  if (activeTool === "merge") {
    for (const f of files) {
      if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
        mergeFiles.push({
          name: f.name,
          size: f.size,
          bytes: new Uint8Array(await f.arrayBuffer()),
          rotate: 0
        });
      }
    }
    renderMergeQueue();
    setStatus(`Queue has ${mergeFiles.length} PDF(s). Add at least 2 to merge.`, "ok");
    return;
  }

  if (activeTool === "split") {
    const f = files.find((x) => x.type === "application/pdf" || x.name.toLowerCase().endsWith(".pdf")) || files[0];
    await loadSplitPdf(f);
    return;
  }

  photoItems = [];
  redactBoxes = [];
  for (const f of files) {
    if (!f.type.startsWith("image/")) continue;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const img = await loadImg(f);
    photoItems.push({
      name: f.name,
      size: f.size,
      img,
      exif: inspectJpegExif(bytes)
    });
  }
  if (!photoItems.length) { setStatus("Please select valid image files (JPG, PNG, WebP).", "warn"); return; }
  if (activeTool === "collage" && photoItems.length === 1) collageLayoutEl.value = "single";
  if (activeTool === "print") renderPrintSheet();
  else {
    renderCollageAndExif();
    setStatus("Preview ready. Draw redaction boxes or add a watermark before downloading.", "ok");
  }
}

/* ---------- Event Bindings ---------- */

tabs.forEach((t) => t.addEventListener("click", () => switchTool(t.dataset.tool)));
fileInput.addEventListener("change", (e) => handleFiles(e.target.files));

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("dragover"); })
);
["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (ev === "drop" && e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  })
);

btnMergeClear.addEventListener("click", () => { mergeFiles = []; renderMergeQueue(); setStatus("Cleared PDF merge queue.", ""); });
btnMergeRun.addEventListener("click", runMerge);

btnSplitAll.addEventListener("click", () => {
  splitPages.forEach((p) => { if (!p.deleted) p.selected = true; });
  renderSplitGrid();
});
btnSplitNone.addEventListener("click", () => {
  splitPages.forEach((p) => { p.selected = false; });
  renderSplitGrid();
});
btnSplitExtract.addEventListener("click", runSplitExtract);
btnSplitZip.addEventListener("click", runSplitToZip);

[printPaperEl, printCopiesEl, printSizeEl, printGuidesEl].forEach((el) => el.addEventListener("change", renderPrintSheet));
btnPrintJpg.addEventListener("click", async () => {
  const bytes = await canvasToJpegBytes(canvas, 0.92, 300);
  const blob = new Blob([bytes], { type: "image/jpeg" });
  downloadBlob(blob, `oneline_passport_${printPaperEl.value}_300dpi.jpg`);
  statSize.textContent = fmtSize(blob.size);
});
btnPrintPdf.addEventListener("click", async () => {
  const bytes = await canvasToJpegBytes(canvas, 0.92, 300);
  const blob = new Blob([buildPdfFromJpegs([{ bytes, width: canvas.width, height: canvas.height }])], { type: "application/pdf" });
  downloadBlob(blob, `oneline_passport_${printPaperEl.value}.pdf`);
  statSize.textContent = fmtSize(blob.size);
});

[collageLayoutEl, collageGapEl].forEach((el) =>
  el.addEventListener("change", () => {
    redactBoxes = [];
    renderCollageAndExif();
  })
);

btnRedactToggle.addEventListener("click", () => {
  redactMode = !redactMode;
  btnRedactToggle.classList.toggle("active", redactMode);
  canvas.classList.toggle("redact-mode", redactMode);
  redactHintEl.textContent = redactMode
    ? "Redaction active: drag directly on the preview image to draw a solid black box."
    : "Enable Draw Redact Box to drag solid black rectangles over account numbers or sensitive ID fields before exporting.";
});
btnRedactUndo.addEventListener("click", () => { redactBoxes.pop(); renderCollageAndExif(); });
btnRedactClear.addEventListener("click", () => { redactBoxes = []; renderCollageAndExif(); });

btnCollageJpg.addEventListener("click", async () => {
  const bytes = await canvasToJpegBytes(canvas, 0.92, 150);
  const blob = new Blob([bytes], { type: "image/jpeg" });
  downloadBlob(blob, "oneline_clean_redacted.jpg");
  statSize.textContent = fmtSize(blob.size);
  setStatus(`Exported flattened, EXIF-free JPG (${fmtSize(blob.size)}).`, "ok");
});
btnCollagePdf.addEventListener("click", async () => {
  const bytes = await canvasToJpegBytes(canvas, 0.92, 150);
  const blob = new Blob([buildPdfFromJpegs([{ bytes, width: canvas.width, height: canvas.height }])], { type: "application/pdf" });
  downloadBlob(blob, "oneline_clean_redacted.pdf");
  statSize.textContent = fmtSize(blob.size);
  setStatus(`Exported flattened PDF (${fmtSize(blob.size)}).`, "ok");
});

wmOpacityEl.addEventListener("input", () => {
  wmOpacityValEl.textContent = `${wmOpacityEl.value}%`;
  if (activeTool === "print" && photoItems.length) renderPrintSheet();
  else if (activeTool === "collage" && photoItems.length) renderCollageAndExif();
});
[wmEnableEl, wmTextEl, wmPosEl].forEach((el) =>
  el.addEventListener("change", () => {
    if (activeTool === "print" && photoItems.length) renderPrintSheet();
    else if (activeTool === "collage" && photoItems.length) renderCollageAndExif();
  })
);

switchTool("merge");
