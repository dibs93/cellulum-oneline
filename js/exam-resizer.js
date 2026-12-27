/**
 * onEline Phase 1 v2 — Zero-Upload Exam Photo, Signature, Thumb & PDF Resizer
 * Features:
 *  - 4-Corner Perspective Flatten (projective homography + bilinear warp + corner loupe)
 *  - Multi-Image -> Single Compressed PDF queue + Existing PDF Compression
 *  - Min-Max KB Guard + Real 200/300 DPI JFIF Header Patcher
 *  - px / cm / mm Unit Switcher, Face Framing Guide, Brightness/Contrast, Name/Date Strip
 */

const PRESETS = {
  photo: [
    { id: "csir", label: "CSIR NET Dec 2026 Photo (3.5×4.5 cm • 10–200 KB)", w: 413, h: 531, minKb: 10, maxKb: 180, dpi: 300 },
    { id: "gate", label: "GATE 2027 Photo (530×690 px max • 5–600 KB)", w: 480, h: 640, minKb: 5, maxKb: 250, dpi: 300 },
    { id: "upsc", label: "UPSC 2026 Photo (400×400 px • 20–200 KB • 75% face)", w: 400, h: 400, minKb: 20, maxKb: 180, dpi: 300 },
    { id: "ssc", label: "SSC Photo (350×450 px • 20–50 KB)", w: 350, h: 450, minKb: 20, maxKb: 48, dpi: 200 },
    { id: "neet_pass", label: "NEET UG 2026 Passport Photo (413×531 px • 10–200 KB)", w: 413, h: 531, minKb: 10, maxKb: 180, dpi: 300 },
    { id: "neet_post", label: "NEET UG Postcard 4×6 in (800×1200 px • 10–200 KB)", w: 800, h: 1200, minKb: 10, maxKb: 190, dpi: 200 },
    { id: "ibps", label: "IBPS / SBI PO Photo (200×230 px • 20–50 KB)", w: 200, h: 230, minKb: 20, maxKb: 48, dpi: 200 },
    { id: "pan_nsdl", label: "PAN NSDL (Protean) Photo (3.5×2.5 cm • 200 DPI • ≤50 KB)", w: 197, h: 276, minKb: 5, maxKb: 48, dpi: 200 },
    { id: "pan_uti", label: "PAN UTIITSL Photo (213×213 px • 300 DPI • ≤30 KB)", w: 213, h: 213, minKb: 5, maxKb: 28, dpi: 300 },
    { id: "passport", label: "Passport Seva Photo (413×531 px • 300 DPI • 20–50 KB)", w: 413, h: 531, minKb: 20, maxKb: 48, dpi: 300 },
    { id: "custom", label: "Custom Photo Dimensions & KB", w: 413, h: 531, minKb: 10, maxKb: 100, dpi: 300 }
  ],
  signature: [
    { id: "csir_sig", label: "CSIR NET Dec 2026 Sign (400×150 px • 10–50 KB)", w: 400, h: 150, minKb: 10, maxKb: 45, dpi: 200 },
    { id: "gate_sig", label: "GATE 2027 Sign (560×170 px • 3–300 KB)", w: 560, h: 170, minKb: 3, maxKb: 120, dpi: 200 },
    { id: "ssc_sig", label: "SSC CGL 2026 Sign (~6×2 cm • 472×157 px • 10–20 KB)", w: 472, h: 157, minKb: 10, maxKb: 19, dpi: 200 },
    { id: "neet_sig", label: "NEET UG 2026 Sign (350×150 px • 10–30 KB safe)", w: 350, h: 150, minKb: 10, maxKb: 29, dpi: 200 },
    { id: "ibps_sig", label: "IBPS / SBI Sign (140×60 px • 10–20 KB)", w: 140, h: 60, minKb: 10, maxKb: 19, dpi: 200 },
    { id: "upsc_sig", label: "UPSC 2026 Triple Sign (400×400 px • 20–100 KB)", w: 400, h: 400, minKb: 20, maxKb: 95, dpi: 200 },
    { id: "pan_nsdl_sig", label: "PAN NSDL Sign (2×4.5 cm • 354×157 px • 200 DPI • ≤50 KB)", w: 354, h: 157, minKb: 5, maxKb: 48, dpi: 200 },
    { id: "pan_uti_sig", label: "PAN UTIITSL Sign (600 DPI B&W • ≤60 KB)", w: 400, h: 200, minKb: 5, maxKb: 58, dpi: 600 },
    { id: "custom_sig", label: "Custom Signature Size", w: 400, h: 150, minKb: 10, maxKb: 30, dpi: 200 }
  ],
  thumb: [
    { id: "neet_thumb", label: "NEET UG 2026 Fingers & Thumb (600×400 px • 50–200 KB)", w: 600, h: 400, minKb: 50, maxKb: 185, dpi: 200 },
    { id: "ibps_thumb", label: "IBPS / SBI Left Thumb (240×240 px • 200 DPI • 20–50 KB)", w: 240, h: 240, minKb: 20, maxKb: 48, dpi: 200 },
    { id: "ibps_decl", label: "IBPS Handwritten Declaration (800×400 px • 200 DPI • 50–100 KB)", w: 800, h: 400, minKb: 50, maxKb: 95, dpi: 200 },
    { id: "psc_thumb", label: "State PSC Thumb Impression (300×150 px • 10–50 KB)", w: 300, h: 150, minKb: 10, maxKb: 45, dpi: 200 },
    { id: "custom_thumb", label: "Custom Thumb / Declaration", w: 240, h: 240, minKb: 10, maxKb: 50, dpi: 200 }
  ]
};

// DOM Elements
const modeTabs = document.querySelectorAll(".mode-tab");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("file-input");
const dropTitle = document.getElementById("drop-title");
const dropSub = document.getElementById("drop-sub");
const imageControls = document.getElementById("image-controls");
const pdfControls = document.getElementById("pdf-controls");

const presetSelect = document.getElementById("preset-select");
const widthInput = document.getElementById("width-input");
const heightInput = document.getElementById("height-input");
const unitSelect = document.getElementById("unit-select");
const minKbInput = document.getElementById("min-kb");
const maxKbInput = document.getElementById("max-kb");
const outputFormat = document.getElementById("output-format");
const dpiSelect = document.getElementById("dpi-select");
const zoomSlider = document.getElementById("zoom-slider");
const zoomVal = document.getElementById("zoom-val");
const brightSlider = document.getElementById("bright-slider");
const brightVal = document.getElementById("bright-val");
const contrastSlider = document.getElementById("contrast-slider");
const contrastVal = document.getElementById("contrast-val");
const bgColor = document.getElementById("bg-color");
const faceGuideCb = document.getElementById("face-guide");
const sigEnhance = document.getElementById("sig-enhance");
const addNameDate = document.getElementById("add-name-date");
const nameDateFields = document.getElementById("name-date-fields");
const captionName = document.getElementById("caption-name");
const captionDate = document.getElementById("caption-date");

const btnFlattenToggle = document.getElementById("btn-flatten-toggle");
const btnRotate = document.getElementById("btn-rotate");
const btnResetPan = document.getElementById("btn-reset-pan");
const btnUnflatten = document.getElementById("btn-unflatten");
const flattenBanner = document.getElementById("flatten-banner");
const btnFlattenCancel = document.getElementById("btn-flatten-cancel");
const btnFlattenApply = document.getElementById("btn-flatten-apply");

const pdfTargetKb = document.getElementById("pdf-target-kb");
const pdfDpi = document.getElementById("pdf-dpi");
const pdfQueueEl = document.getElementById("pdf-queue");
const pdfStatus = document.getElementById("pdf-status");

const previewHeading = document.getElementById("preview-heading");
const previewHint = document.getElementById("preview-hint");
const emptyPreview = document.getElementById("empty-preview");
const canvas = document.getElementById("preview-canvas");
const ctx = canvas.getContext("2d");
const kbGuardEl = document.getElementById("kb-guard");

const statOrig = document.getElementById("stat-orig");
const statOut = document.getElementById("stat-out");
const statDim = document.getElementById("stat-dim");
const btnProcess = document.getElementById("btn-process");
const btnDownload = document.getElementById("btn-download");

// Offscreen export canvas (never includes face guide overlay!)
const exportCanvas = document.createElement("canvas");
const exportCtx = exportCanvas.getContext("2d");

let mode = "photo";
let currentUnit = "px";
let origImg = null;       // untouched original image
let activeImg = null;     // current image (origImg or perspective-flattened canvas)
let isFlattened = false;

let origFileName = "oneline";
let origBytes = 0;

let zoom = 1.0;
let panX = 0;
let panY = 0;
let rotation = 0;
let draggingPan = false;
let dragStartX = 0;
let dragStartY = 0;

let lastBlob = null;
let lastExt = "jpg";

// 4-Corner Flatten state
let flattenMode = false;
let flattenTargetPdfIdx = -1; // -1 = single image mode, >=0 = PDF queue item index
let flattenSrcImg = null;
let corners = []; // [{x,y}, {x,y}, {x,y}, {x,y}] in source image pixel coords (TL, TR, BR, BL)
let activeCornerIdx = -1;
let flattenScale = 1;

// PDF mode state
let loadedPdfBytes = null;
let pdfImages = []; // [{ id, name, size, origImg, img, thumbUrl, flattened }]

function formatKB(bytes) {
  if (!bytes) return "—";
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function getDpi() {
  return Number(dpiSelect.value) || 300;
}

function getTargetPixels() {
  const dpi = getDpi();
  const rawW = Number(widthInput.value) || 413;
  const rawH = Number(heightInput.value) || 531;
  let w = rawW;
  let h = rawH;
  if (currentUnit === "cm") {
    w = Math.round((rawW / 2.54) * dpi);
    h = Math.round((rawH / 2.54) * dpi);
  } else if (currentUnit === "mm") {
    w = Math.round((rawW / 25.4) * dpi);
    h = Math.round((rawH / 25.4) * dpi);
  }
  return {
    w: Math.max(40, Math.min(3000, Math.round(w))),
    h: Math.max(40, Math.min(3000, Math.round(h)))
  };
}

function setInputsFromPixels(pxW, pxH) {
  const dpi = getDpi();
  if (currentUnit === "px") {
    widthInput.value = Math.round(pxW);
    heightInput.value = Math.round(pxH);
  } else if (currentUnit === "cm") {
    widthInput.value = ((pxW / dpi) * 2.54).toFixed(2);
    heightInput.value = ((pxH / dpi) * 2.54).toFixed(2);
  } else {
    widthInput.value = ((pxW / dpi) * 25.4).toFixed(1);
    heightInput.value = ((pxH / dpi) * 25.4).toFixed(1);
  }
}

function populatePresets() {
  const list = PRESETS[mode] || PRESETS.photo;
  presetSelect.innerHTML = "";
  list.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    presetSelect.appendChild(opt);
  });
  applyPreset(list[0]);
}

function applyPreset(p) {
  if (!p) return;
  dpiSelect.value = String(p.dpi || 300);
  setInputsFromPixels(p.w, p.h);
  minKbInput.value = p.minKb;
  maxKbInput.value = p.maxKb;
  if (activeImg && !flattenMode) renderAndOptimize();
}

function switchMode(newMode) {
  if (flattenMode) exitFlattenMode(false);
  mode = newMode;
  modeTabs.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));

  if (mode === "pdf") {
    imageControls.hidden = true;
    pdfControls.hidden = false;
    fileInput.accept = "image/*,.pdf,application/pdf";
    fileInput.multiple = true;
    dropTitle.textContent = "Tap to choose PDF or Multiple Photos";
    dropSub.textContent = "Compress an existing PDF, OR select 2–10 phone photos to build 1 PDF";
    kbGuardEl.hidden = true;
    btnUnflatten.hidden = true;
  } else {
    imageControls.hidden = false;
    pdfControls.hidden = true;
    fileInput.accept = "image/*";
    fileInput.multiple = false;
    const labels = {
      photo: "Tap to choose Photo / Image",
      signature: "Tap to choose Signature image",
      thumb: "Tap to choose Left Thumb Impression"
    };
    dropTitle.textContent = labels[mode] || labels.photo;
    dropSub.textContent = "JPG, PNG, or WebP — supports 4-corner flatten & exact KB";
    sigEnhance.checked = mode === "signature";
    faceGuideCb.checked = mode === "photo";
    populatePresets();
  }
}

/* ---------- Render Export Canvas & Live Preview (with Face Guide) ---------- */

function drawExportCanvas() {
  if (!activeImg) return;
  const { w, h } = getTargetPixels();
  exportCanvas.width = w;
  exportCanvas.height = h;
  exportCtx.imageSmoothingEnabled = true;
  exportCtx.imageSmoothingQuality = "high";

  exportCtx.fillStyle = bgColor.value || "#ffffff";
  exportCtx.fillRect(0, 0, w, h);

  const captionH = addNameDate.checked ? Math.max(36, Math.round(h * 0.14)) : 0;
  const drawH = h - captionH;

  const rad = (rotation * Math.PI) / 180;
  const rot90 = rotation % 180 !== 0;
  const srcW = rot90 ? activeImg.height : activeImg.width;
  const srcH = rot90 ? activeImg.width : activeImg.height;
  const baseScale = Math.max(w / srcW, drawH / srcH);
  const scale = baseScale * zoom;

  exportCtx.save();
  exportCtx.beginPath();
  exportCtx.rect(0, 0, w, drawH);
  exportCtx.clip();
  exportCtx.filter = `brightness(${brightSlider.value}%) contrast(${contrastSlider.value}%)`;
  exportCtx.translate(w / 2 + panX, drawH / 2 + panY);
  exportCtx.rotate(rad);
  const drawSrc = getStepDownSource(activeImg, scale);
  exportCtx.scale(scale * (activeImg.width / drawSrc.width), scale * (activeImg.height / drawSrc.height));
  exportCtx.drawImage(drawSrc, -drawSrc.width / 2, -drawSrc.height / 2);
  exportCtx.restore();

  // Signature Ink Enhancer
  if (sigEnhance.checked) {
    const imgData = exportCtx.getImageData(0, 0, w, drawH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const val = lum > 175 ? 255 : Math.max(0, Math.round((lum - 40) * 1.15));
      d[i] = d[i + 1] = d[i + 2] = val;
    }
    exportCtx.putImageData(imgData, 0, 0);
  }

  // Name & Date Strip
  if (addNameDate.checked && captionH > 0) {
    exportCtx.fillStyle = "#ffffff";
    exportCtx.fillRect(0, drawH, w, captionH);
    exportCtx.strokeStyle = "#cbd5e1";
    exportCtx.lineWidth = 1;
    exportCtx.beginPath();
    exportCtx.moveTo(0, drawH);
    exportCtx.lineTo(w, drawH);
    exportCtx.stroke();

    const nameStr = (captionName.value || "").trim().toUpperCase();
    const dateStr = (captionDate.value || "").trim();
    exportCtx.fillStyle = "#0f172a";
    exportCtx.textAlign = "center";
    exportCtx.textBaseline = "middle";
    const fontSize = Math.max(10, Math.round(captionH * (nameStr && dateStr ? 0.34 : 0.48)));
    exportCtx.font = `bold ${fontSize}px system-ui, sans-serif`;

    if (nameStr && dateStr) {
      exportCtx.fillText(nameStr, w / 2, drawH + captionH * 0.33, w - 12);
      exportCtx.fillText(dateStr, w / 2, drawH + captionH * 0.72, w - 12);
    } else {
      exportCtx.fillText(nameStr || dateStr || "NAME / DATE", w / 2, drawH + captionH * 0.52, w - 12);
    }
  }
}

function renderLivePreview() {
  if (!activeImg || flattenMode) return;
  drawExportCanvas();

  canvas.width = exportCanvas.width;
  canvas.height = exportCanvas.height;
  ctx.drawImage(exportCanvas, 0, 0);

  // Non-exported Face & Head Framing Guide overlay
  if (mode === "photo" && faceGuideCb.checked) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.strokeStyle = "rgba(20, 184, 166, 0.72)";
    ctx.lineWidth = Math.max(1.5, w * 0.004);
    ctx.setLineDash([6, 5]);
    // Head oval
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.42, w * 0.28, h * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Eye line
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.40);
    ctx.lineTo(w * 0.82, h * 0.40);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------- JFIF DPI Header Patcher (Real 200 / 300 DPI Metadata) ---------- */

/* ---------- Minimum-size padding (invisible JPEG comment segments) ---------- */

// Many portals enforce a MINIMUM file size (e.g. 10 KB for a 140x60 signature). A tiny, clean JPEG can't
// reach that, so we add harmless COM (comment) segments after the JFIF header. Decoders ignore them.
function padJpegToMin(bytes, minBytes, maxBytes) {
  // Add harmless JPEG COM segments so very small portal photos meet the minimum size.
  // A small 2% headroom helps avoid borderline failures, while maxBytes remains a hard cap.
  const target = Math.min(Math.ceil(minBytes * 1.02), maxBytes);
  if (bytes.length >= target || bytes.length < 20 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;

  let insertAt = 2;
  // Preserve the JFIF APP0 segment (including its DPI metadata) before inserting COM segments.
  if (bytes[2] === 0xff && bytes[3] === 0xe0 && bytes.length >= 6) {
    const app0Length = (bytes[4] << 8) | bytes[5];
    const app0End = 4 + app0Length;
    if (app0Length >= 2 && app0End <= bytes.length) insertAt = app0End;
  }

  let remaining = target - bytes.length;
  const segments = [];
  while (remaining > 0) {
    // JPEG segment length includes its two-byte length field and cannot exceed 65535.
    const payloadLength = Math.min(65500, Math.max(2, remaining - 4));
    const segment = new Uint8Array(4 + payloadLength);
    segment[0] = 0xff;
    segment[1] = 0xfe; // COM marker; ignored by normal JPEG decoders
    const lengthField = payloadLength + 2;
    segment[2] = (lengthField >> 8) & 0xff;
    segment[3] = lengthField & 0xff;
    segment.fill(0x20, 4);
    segments.push(segment);
    remaining -= segment.length;
  }

  const extraLength = segments.reduce((sum, segment) => sum + segment.length, 0);
  const output = new Uint8Array(bytes.length + extraLength);
  output.set(bytes.subarray(0, insertAt), 0);
  let offset = insertAt;
  for (const segment of segments) {
    output.set(segment, offset);
    offset += segment.length;
  }
  output.set(bytes.subarray(insertAt), offset);
  return output;
}

/* ---------- High-quality downscaling (halve step by step, then final draw) ---------- */

let stepDownCache = { img: null, level: -1, canvas: null };

function getStepDownSource(img, scale) {
  let level = 0;
  let s = scale;
  while (s < 0.5 && level < 6) { s *= 2; level++; }
  if (level === 0) return img;
  if (stepDownCache.img === img && stepDownCache.level === level) return stepDownCache.canvas;
  let cur = img;
  let w = img.width;
  let h = img.height;
  for (let i = 0; i < level; i++) {
    w = Math.max(1, Math.round(w / 2));
    h = Math.max(1, Math.round(h / 2));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(cur, 0, 0, w, h);
    cur = c;
  }
  stepDownCache = { img, level, canvas: cur };
  return cur;
}

function patchJpegDpi(jpegBytes, dpi) {
  // Check SOI (FF D8) and APP0 JFIF marker (FF E0 ... 'JFIF\0')
  if (jpegBytes.length < 20 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return jpegBytes;
  if (jpegBytes[2] === 0xff && jpegBytes[3] === 0xe0 &&
      jpegBytes[6] === 0x4a && jpegBytes[7] === 0x46 && jpegBytes[8] === 0x49 && jpegBytes[9] === 0x46) {
    const out = new Uint8Array(jpegBytes);
    out[13] = 1; // 1 = dots per inch
    out[14] = (dpi >> 8) & 0xff;
    out[15] = dpi & 0xff;
    out[16] = (dpi >> 8) & 0xff;
    out[17] = dpi & 0xff;
    return out;
  }
  return jpegBytes;
}

function canvasToBlob(c, mime, quality) {
  return new Promise((resolve) => c.toBlob(resolve, mime, quality));
}

async function compressCanvasToRange(c, mime, minBytes, maxBytes, dpi) {
  let lo = 0.10;
  let hi = 0.98;

  async function make(q) {
    const raw = await canvasToBlob(c, mime, q);
    if (mime === "image/jpeg" && dpi) {
      const bytes = patchJpegDpi(new Uint8Array(await raw.arrayBuffer()), dpi);
      return new Blob([bytes], { type: "image/jpeg" });
    }
    return raw;
  }

  let best = await make(hi);
  if (best.size <= maxBytes) return best;

  let smallest = await make(lo);
  if (smallest.size >= maxBytes) return smallest;

  best = smallest;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    const b = await make(mid);
    if (b.size <= maxBytes) {
      best = b;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return best;
}

let renderToken = 0;

async function renderAndOptimize() {
  if (!activeImg || flattenMode) return;
  const token = ++renderToken;
  renderLivePreview();

  const fmt = outputFormat.value;
  const dpi = getDpi();
  const minKb = Math.max(1, Number(minKbInput.value) || 1);
  const maxKb = Math.max(minKb, Number(maxKbInput.value) || 50);
  // Portals disagree on whether 1 KB = 1000 or 1024 bytes. Stay under the max by the stricter (1000) rule
  // and over the min by the stricter (1024) rule, so the file passes either way.
  const maxBytes = Math.floor(maxKb * 1000);
  const minBytes = Math.min(Math.ceil(minKb * 1024) + 128, maxBytes);
  let wasPadded = false;

  if (fmt === "application/pdf") {
    const jpegBudget = Math.max(3072, maxBytes - 1600);
    const jBlob = await compressCanvasToRange(exportCanvas, "image/jpeg", minBytes, jpegBudget, dpi);
    const jBytes = new Uint8Array(await jBlob.arrayBuffer());
    const pdfBytes = buildPdfFromJpegs([{ bytes: jBytes, width: exportCanvas.width, height: exportCanvas.height }]);
    if (token !== renderToken) return;
    lastBlob = new Blob([pdfBytes], { type: "application/pdf" });
    lastExt = "pdf";
  } else {
    let blob = await compressCanvasToRange(exportCanvas, fmt, minBytes, maxBytes, dpi);
    if (fmt === "image/jpeg" && blob.size < Math.min(Math.ceil(minBytes * 1.02), maxBytes)) {
      const originalSize = blob.size;
      const padded = padJpegToMin(new Uint8Array(await blob.arrayBuffer()), minBytes, maxBytes);
      if (padded.length <= maxBytes) {
        blob = new Blob([padded], { type: "image/jpeg" });
        wasPadded = blob.size > originalSize;
      }
    }
    if (token !== renderToken) return;
    lastBlob = blob;
    lastExt = fmt === "image/webp" ? "webp" : "jpg";
  }

  statOrig.textContent = formatKB(origBytes);
  statOut.textContent = formatKB(lastBlob.size);
  statDim.textContent = `${exportCanvas.width}×${exportCanvas.height} • ${dpi} DPI`;

  kbGuardEl.hidden = false;
  if (lastBlob.size > maxBytes) {
    statOut.className = "warn";
    kbGuardEl.className = "kb-guard warn";
    kbGuardEl.textContent = `⚠ Above Max (${maxKb} KB) — reduce pixel dimensions slightly to shrink further.`;
  } else if (lastBlob.size < minBytes) {
    statOut.className = "warn";
    kbGuardEl.className = "kb-guard warn";
    kbGuardEl.textContent = `⚠ Below Min (${minKb} KB) — choose JPG output (it is padded automatically) or increase the pixel dimensions.`;
  } else {
    statOut.className = "ok";
    kbGuardEl.className = "kb-guard ok";
    kbGuardEl.textContent = `✓ Portal Ready: ${formatKB(lastBlob.size)} (inside ${minKb}–${maxKb} KB • ${dpi} DPI)${wasPadded ? " • padded to meet the minimum size" : ""}`;
  }

  btnProcess.disabled = false;
  btnDownload.disabled = false;
  btnFlattenToggle.disabled = false;
  btnRotate.disabled = false;
  btnResetPan.disabled = false;
  btnUnflatten.hidden = !isFlattened;
}

/* ---------- 4-Corner Perspective Flatten (Pure JS Projective Homography) ---------- */

function enterFlattenMode(sourceImage, pdfIdx = -1) {
  if (!sourceImage) return;
  flattenMode = true;
  flattenTargetPdfIdx = pdfIdx;
  flattenSrcImg = sourceImage;

  const maxDisp = 520;
  flattenScale = Math.min(1, maxDisp / Math.max(sourceImage.width, sourceImage.height));
  canvas.width = Math.round(sourceImage.width * flattenScale);
  canvas.height = Math.round(sourceImage.height * flattenScale);
  canvas.classList.add("flatten-mode");
  canvas.hidden = false;
  emptyPreview.hidden = true;

  // Start corners inset 10% so handles are easy to grab on touchscreens
  const ix = sourceImage.width * 0.1;
  const iy = sourceImage.height * 0.1;
  corners = [
    { x: ix, y: iy },
    { x: sourceImage.width - ix, y: iy },
    { x: sourceImage.width - ix, y: sourceImage.height - iy },
    { x: ix, y: sourceImage.height - iy }
  ];

  previewHeading.textContent = "4-Corner Perspective Flatten";
  previewHint.textContent = "Drag corners to document edges";
  flattenBanner.hidden = false;
  btnFlattenToggle.classList.add("active");
  drawFlattenOverlay();
}

function exitFlattenMode(applied) {
  flattenMode = false;
  activeCornerIdx = -1;
  canvas.classList.remove("flatten-mode");
  flattenBanner.hidden = true;
  btnFlattenToggle.classList.remove("active");
  previewHeading.textContent = "Live Preview";
  previewHint.textContent = mode === "pdf" ? "Page 1 preview" : "Drag to reposition";

  if (!applied) {
    if (mode === "pdf") {
      if (pdfImages.length) buildMultiImagePdf();
    } else if (activeImg) {
      renderAndOptimize();
    }
  }
}

function drawFlattenOverlay() {
  if (!flattenMode || !flattenSrcImg) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(flattenSrcImg, 0, 0, canvas.width, canvas.height);

  // Dim outside quad
  ctx.save();
  ctx.fillStyle = "rgba(5, 15, 23, 0.48)";
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  ctx.moveTo(corners[0].x * flattenScale, corners[0].y * flattenScale);
  for (let i = 3; i >= 0; i--) {
    ctx.lineTo(corners[i].x * flattenScale, corners[i].y * flattenScale);
  }
  ctx.closePath();
  ctx.fill("evenodd");
  ctx.restore();

  // Glowing teal polygon border
  ctx.save();
  ctx.strokeStyle = "#2dd4bf";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  corners.forEach((c, i) => {
    const x = c.x * flattenScale;
    const y = c.y * flattenScale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  // Corner handles
  corners.forEach((c, i) => {
    const x = c.x * flattenScale;
    const y = c.y * flattenScale;
    ctx.beginPath();
    ctx.arc(x, y, i === activeCornerIdx ? 12 : 9, 0, Math.PI * 2);
    ctx.fillStyle = i === activeCornerIdx ? "#0ea5e9" : "#14b8a6";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  });

  // Magnifier loupe while dragging a corner so fingers never block precision placement
  if (activeCornerIdx >= 0) {
    const c = corners[activeCornerIdx];
    const loupeR = 42;
    const lx = c.x * flattenScale < canvas.width / 2 ? canvas.width - loupeR - 14 : loupeR + 14;
    const ly = loupeR + 14;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(lx - loupeR, ly - loupeR, loupeR * 2, loupeR * 2);
    const cropR = 32;
    ctx.drawImage(
      flattenSrcImg,
      c.x - cropR, c.y - cropR, cropR * 2, cropR * 2,
      lx - loupeR, ly - loupeR, loupeR * 2, loupeR * 2
    );
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx - 12, ly); ctx.lineTo(lx + 12, ly);
    ctx.moveTo(lx, ly - 12); ctx.lineTo(lx, ly + 12);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function solveLinear8(A, b) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];
    const piv = A[i][i] || 1e-12;
    for (let j = i; j < n; j++) A[i][j] /= piv;
    b[i] /= piv;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = A[k][i];
      for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
  }
  return b;
}

function computeHomography(dstPts, srcPts) {
  // Maps destination rectangle (x,y) -> source quad (u,v)
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = dstPts[i];
    const { x: u, y: v } = srcPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solveLinear8(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

function warpPerspective(srcImg, quad) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  let outW = Math.round(Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2])));
  let outH = Math.round(Math.max(dist(quad[0], quad[3]), dist(quad[1], quad[2])));

  // Cap warp resolution to keep mobile RAM & speed snappy
  const maxDim = 1400;
  if (Math.max(outW, outH) > maxDim) {
    const r = maxDim / Math.max(outW, outH);
    outW = Math.round(outW * r);
    outH = Math.round(outH * r);
  }
  outW = Math.max(60, outW);
  outH = Math.max(60, outH);

  // Extract source pixels
  const sCan = document.createElement("canvas");
  sCan.width = srcImg.width;
  sCan.height = srcImg.height;
  const sCtx = sCan.getContext("2d");
  sCtx.drawImage(srcImg, 0, 0);
  const srcData = sCtx.getImageData(0, 0, sCan.width, sCan.height);
  const sd = srcData.data;
  const sw = sCan.width;
  const sh = sCan.height;

  const dCan = document.createElement("canvas");
  dCan.width = outW;
  dCan.height = outH;
  const dCtx = dCan.getContext("2d");
  const dstData = dCtx.createImageData(outW, outH);
  const dd = dstData.data;

  const dstQuad = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 }
  ];
  const H = computeHomography(dstQuad, quad);

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = H[6] * x + H[7] * y + 1;
      const u = (H[0] * x + H[1] * y + H[2]) / denom;
      const v = (H[3] * x + H[4] * y + H[5]) / denom;

      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      const outIdx = (y * outW + x) * 4;

      if (x0 >= 0 && y0 >= 0 && x0 < sw - 1 && y0 < sh - 1) {
        const fx = u - x0;
        const fy = v - y0;
        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        dd[outIdx] = sd[i00] * w00 + sd[i10] * w10 + sd[i01] * w01 + sd[i11] * w11;
        dd[outIdx + 1] = sd[i00 + 1] * w00 + sd[i10 + 1] * w10 + sd[i01 + 1] * w01 + sd[i11 + 1] * w11;
        dd[outIdx + 2] = sd[i00 + 2] * w00 + sd[i10 + 2] * w10 + sd[i01 + 2] * w01 + sd[i11 + 2] * w11;
        dd[outIdx + 3] = 255;
      } else {
        dd[outIdx] = dd[outIdx + 1] = dd[outIdx + 2] = 255;
        dd[outIdx + 3] = 255;
      }
    }
  }
  dCtx.putImageData(dstData, 0, 0);
  return dCan;
}

/* ---------- Pure JS Multi-Page JPEG-to-PDF Builder (Escaped Cleanly) ---------- */

function buildPdfFromJpegs(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0];

  function pushStr(s) {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  }
  function pushBytes(b) {
    chunks.push(b);
    offset += b.length;
  }

  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  offsets.push(offset);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(offset);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((pg, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;

    const ptW = Math.round(pg.width * 0.75);
    const ptH = Math.round(pg.height * 0.75);
    const stream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;

    offsets.push(offset);
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    offsets.push(offset);
    pushStr(`${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);

    offsets.push(offset);
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`
    );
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
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/* ---------- Multi-Image-to-PDF Queue & Existing PDF Compressor ---------- */

function renderPdfQueue() {
  pdfQueueEl.innerHTML = "";
  pdfImages.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "pdf-item";
    row.innerHTML = `
      <div class="pdf-item-left">
        <img class="pdf-thumb" src="${item.thumbUrl}" alt="" />
        <div>
          <div class="pdf-name">${idx + 1}. ${item.name}</div>
          <div style="font-size:0.7rem;color:var(--muted);">${formatKB(item.size)}${item.flattened ? " • Flattened ✓" : ""}</div>
        </div>
      </div>
      <div class="pdf-item-actions">
        <button type="button" class="btn-glass btn-sm" data-act="flatten" data-idx="${idx}" title="4-Corner Flatten">📐</button>
        <button type="button" class="btn-glass btn-sm" data-act="up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="btn-glass btn-sm" data-act="down" data-idx="${idx}" ${idx === pdfImages.length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" class="btn-glass btn-sm" data-act="del" data-idx="${idx}">✕</button>
      </div>
    `;
    pdfQueueEl.appendChild(row);
  });

  pdfQueueEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.idx);
      const act = btn.dataset.act;
      if (act === "flatten") {
        enterFlattenMode(pdfImages[i].origImg, i);
      } else if (act === "up" && i > 0) {
        [pdfImages[i - 1], pdfImages[i]] = [pdfImages[i], pdfImages[i - 1]];
        renderPdfQueue();
        buildMultiImagePdf();
      } else if (act === "down" && i < pdfImages.length - 1) {
        [pdfImages[i + 1], pdfImages[i]] = [pdfImages[i], pdfImages[i + 1]];
        renderPdfQueue();
        buildMultiImagePdf();
      } else if (act === "del") {
        pdfImages.splice(i, 1);
        renderPdfQueue();
        if (pdfImages.length) buildMultiImagePdf();
        else {
          emptyPreview.hidden = false;
          canvas.hidden = true;
          btnDownload.disabled = true;
        }
      }
    });
  });
}

async function buildMultiImagePdf() {
  if (!pdfImages.length) return;
  btnProcess.disabled = true;
  btnDownload.disabled = true;

  const targetBytes = Math.max(20, Number(pdfTargetKb.value) || 200) * 1024;
  const maxSide = Math.round(1050 * (Number(pdfDpi.value) || 1.4));
  const perPageBudget = Math.max(8192, Math.floor((targetBytes - 2048) / pdfImages.length));
  const totalOrig = pdfImages.reduce((acc, it) => acc + it.size, 0);

  const off = document.createElement("canvas");
  const octx = off.getContext("2d");
  const pages = [];

  for (let i = 0; i < pdfImages.length; i++) {
    pdfStatus.textContent = `Processing page ${i + 1} of ${pdfImages.length}...`;
    const src = pdfImages[i].img;
    const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
    off.width = Math.round(src.width * scale);
    off.height = Math.round(src.height * scale);
    octx.fillStyle = "#ffffff";
    octx.fillRect(0, 0, off.width, off.height);
    octx.drawImage(src, 0, 0, off.width, off.height);

    if (i === 0) {
      canvas.width = off.width;
      canvas.height = off.height;
      ctx.drawImage(off, 0, 0);
      emptyPreview.hidden = true;
      canvas.hidden = false;
    }

    const jBlob = await compressCanvasToRange(off, "image/jpeg", 4096, perPageBudget, 150);
    pages.push({
      bytes: new Uint8Array(await jBlob.arrayBuffer()),
      width: off.width,
      height: off.height
    });
  }

  const finalPdf = buildPdfFromJpegs(pages);
  lastBlob = new Blob([finalPdf], { type: "application/pdf" });
  lastExt = "pdf";

  statOrig.textContent = formatKB(totalOrig);
  statOut.textContent = formatKB(lastBlob.size);
  statOut.className = lastBlob.size <= targetBytes ? "ok" : "warn";
  statDim.textContent = `${pages.length} page${pages.length === 1 ? "" : "s"}`;
  pdfStatus.textContent = `Ready! Combined ${pages.length} photo(s) into 1 PDF (${formatKB(lastBlob.size)}).`;
  btnProcess.disabled = false;
  btnDownload.disabled = false;
}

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

async function compressPdfFile() {
  if (!loadedPdfBytes) return;
  btnProcess.disabled = true;
  btnDownload.disabled = true;
  pdfStatus.textContent = "Loading local PDF engine and compressing pages...";

  try {
    const pdfjs = await ensurePdfJs();
    const doc = await pdfjs.getDocument({ data: loadedPdfBytes.slice(0) }).promise;
    const totalPages = doc.numPages;
    const scale = Number(pdfDpi.value) || 1.4;
    const targetBytes = Math.max(20, Number(pdfTargetKb.value) || 200) * 1024;
    const perPageBudget = Math.max(8192, Math.floor((targetBytes - 2048) / totalPages));

    const off = document.createElement("canvas");
    const octx = off.getContext("2d");
    const pages = [];

    for (let p = 1; p <= totalPages; p++) {
      pdfStatus.textContent = `Compressing page ${p} of ${totalPages}...`;
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale });
      off.width = Math.round(vp.width);
      off.height = Math.round(vp.height);
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, off.width, off.height);
      await page.render({ canvasContext: octx, viewport: vp }).promise;

      if (p === 1) {
        canvas.width = off.width;
        canvas.height = off.height;
        ctx.drawImage(off, 0, 0);
        emptyPreview.hidden = true;
        canvas.hidden = false;
      }

      const jBlob = await compressCanvasToRange(off, "image/jpeg", 4096, perPageBudget, 150);
      pages.push({
        bytes: new Uint8Array(await jBlob.arrayBuffer()),
        width: off.width,
        height: off.height
      });
    }

    const finalPdf = buildPdfFromJpegs(pages);
    lastBlob = new Blob([finalPdf], { type: "application/pdf" });
    lastExt = "pdf";

    statOrig.textContent = formatKB(origBytes);
    statOut.textContent = formatKB(lastBlob.size);
    statOut.className = lastBlob.size <= targetBytes ? "ok" : "warn";
    statDim.textContent = `${totalPages} page${totalPages === 1 ? "" : "s"}`;
    pdfStatus.textContent = `Done! Compressed ${totalPages} page(s) locally to ${formatKB(lastBlob.size)}.`;
    btnProcess.disabled = false;
    btnDownload.disabled = false;
  } catch (err) {
    pdfStatus.textContent = `Error: ${err.message}`;
    btnProcess.disabled = false;
  }
}

/* ---------- File Loading ---------- */

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid image file"));
    };
    img.src = url;
  });
}

async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  const first = files[0];
  origFileName = first.name.replace(/\.[^.]+$/, "");
  origBytes = first.size;

  // PDF file selected
  if (first.type === "application/pdf" || first.name.toLowerCase().endsWith(".pdf")) {
    if (mode !== "pdf") switchMode("pdf");
    pdfImages = [];
    renderPdfQueue();
    loadedPdfBytes = new Uint8Array(await first.arrayBuffer());
    await compressPdfFile();
    return;
  }

  // Multiple images OR images dropped in PDF mode -> Multi-Image-to-PDF queue
  if (mode === "pdf" || files.length > 1) {
    if (mode !== "pdf") switchMode("pdf");
    loadedPdfBytes = null;
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const img = await loadImageFromFile(f);
      const tCan = document.createElement("canvas");
      tCan.width = 64;
      tCan.height = 64;
      tCan.getContext("2d").drawImage(img, 0, 0, 64, 64);
      pdfImages.push({
        id: Math.random().toString(36).slice(2),
        name: f.name,
        size: f.size,
        origImg: img,
        img: img,
        thumbUrl: tCan.toDataURL("image/jpeg", 0.7),
        flattened: false
      });
    }
    renderPdfQueue();
    await buildMultiImagePdf();
    return;
  }

  // Single image in Photo / Signature / Thumb mode
  const img = await loadImageFromFile(first);
  origImg = img;
  activeImg = img;
  isFlattened = false;
  zoom = 1.0;
  panX = 0;
  panY = 0;
  rotation = 0;
  zoomSlider.value = 100;
  zoomVal.textContent = "100%";
  emptyPreview.hidden = true;
  canvas.hidden = false;
  renderAndOptimize();
}

/* ---------- Pointer Events (Pan + 4-Corner Drag) ---------- */

function canvasPointerCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (flattenMode) {
    const pt = canvasPointerCoords(e);
    let best = -1;
    let bestDist = 28;
    corners.forEach((c, i) => {
      const d = Math.hypot(c.x * flattenScale - pt.x, c.y * flattenScale - pt.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    if (best >= 0) {
      activeCornerIdx = best;
      canvas.setPointerCapture(e.pointerId);
      drawFlattenOverlay();
    }
    return;
  }

  if (!activeImg || mode === "pdf") return;
  draggingPan = true;
  dragStartX = e.clientX - panX;
  dragStartY = e.clientY - panY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (flattenMode && activeCornerIdx >= 0) {
    const pt = canvasPointerCoords(e);
    corners[activeCornerIdx] = {
      x: Math.max(0, Math.min(flattenSrcImg.width, pt.x / flattenScale)),
      y: Math.max(0, Math.min(flattenSrcImg.height, pt.y / flattenScale))
    };
    drawFlattenOverlay();
    return;
  }
  if (!draggingPan) return;
  panX = e.clientX - dragStartX;
  panY = e.clientY - dragStartY;
  renderLivePreview();
});

canvas.addEventListener("pointerup", () => {
  if (flattenMode && activeCornerIdx >= 0) {
    activeCornerIdx = -1;
    drawFlattenOverlay();
    return;
  }
  if (!draggingPan) return;
  draggingPan = false;
  renderAndOptimize();
});

/* ---------- UI Event Bindings ---------- */

modeTabs.forEach((btn) => btn.addEventListener("click", () => switchMode(btn.dataset.mode)));
fileInput.addEventListener("change", (e) => handleFiles(e.target.files));

["dragenter", "dragover"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (ev === "drop" && e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  })
);

presetSelect.addEventListener("change", () => {
  const list = PRESETS[mode] || PRESETS.photo;
  const found = list.find((p) => p.id === presetSelect.value);
  applyPreset(found);
});

unitSelect.addEventListener("change", () => {
  const { w, h } = getTargetPixels();
  currentUnit = unitSelect.value;
  setInputsFromPixels(w, h);
});

dpiSelect.addEventListener("change", () => {
  if (currentUnit !== "px") {
    const { w, h } = getTargetPixels();
    setInputsFromPixels(w, h);
  }
  renderAndOptimize();
});

zoomSlider.addEventListener("input", () => {
  zoom = Number(zoomSlider.value) / 100;
  zoomVal.textContent = `${zoomSlider.value}%`;
  renderLivePreview();
});
zoomSlider.addEventListener("change", renderAndOptimize);

brightSlider.addEventListener("input", () => {
  brightVal.textContent = `${brightSlider.value}%`;
  renderLivePreview();
});
brightSlider.addEventListener("change", renderAndOptimize);

contrastSlider.addEventListener("input", () => {
  contrastVal.textContent = `${contrastSlider.value}%`;
  renderLivePreview();
});
contrastSlider.addEventListener("change", renderAndOptimize);

[widthInput, heightInput, minKbInput, maxKbInput, outputFormat, bgColor, sigEnhance, faceGuideCb, captionName, captionDate].forEach((el) =>
  el.addEventListener("change", renderAndOptimize)
);

addNameDate.addEventListener("change", () => {
  nameDateFields.hidden = !addNameDate.checked;
  renderAndOptimize();
});

btnRotate.addEventListener("click", () => {
  rotation = (rotation + 90) % 360;
  renderAndOptimize();
});

btnResetPan.addEventListener("click", () => {
  zoom = 1.0;
  panX = 0;
  panY = 0;
  zoomSlider.value = 100;
  zoomVal.textContent = "100%";
  renderAndOptimize();
});

btnFlattenToggle.addEventListener("click", () => {
  if (flattenMode) exitFlattenMode(false);
  else if (origImg) enterFlattenMode(origImg, -1);
});

btnFlattenCancel.addEventListener("click", () => exitFlattenMode(false));

btnFlattenApply.addEventListener("click", () => {
  if (!flattenMode || !flattenSrcImg) return;
  const warped = warpPerspective(flattenSrcImg, corners);
  const targetIdx = flattenTargetPdfIdx;
  exitFlattenMode(true);

  if (targetIdx >= 0 && pdfImages[targetIdx]) {
    pdfImages[targetIdx].img = warped;
    pdfImages[targetIdx].flattened = true;
    const tCan = document.createElement("canvas");
    tCan.width = 64;
    tCan.height = 64;
    tCan.getContext("2d").drawImage(warped, 0, 0, 64, 64);
    pdfImages[targetIdx].thumbUrl = tCan.toDataURL("image/jpeg", 0.7);
    renderPdfQueue();
    buildMultiImagePdf();
  } else {
    activeImg = warped;
    isFlattened = true;
    zoom = 1.0;
    panX = 0;
    panY = 0;
    rotation = 0;
    zoomSlider.value = 100;
    zoomVal.textContent = "100%";
    renderAndOptimize();
  }
});

btnUnflatten.addEventListener("click", () => {
  if (!origImg) return;
  activeImg = origImg;
  isFlattened = false;
  renderAndOptimize();
});

btnProcess.addEventListener("click", () => {
  if (mode === "pdf") {
    if (pdfImages.length) buildMultiImagePdf();
    else compressPdfFile();
  } else {
    renderAndOptimize();
  }
});

btnDownload.addEventListener("click", () => {
  if (!lastBlob) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(lastBlob);
  a.download = `${origFileName}_${mode}.${lastExt}`;
  a.click();
  { const href = a.href; setTimeout(() => URL.revokeObjectURL(href), 4000); }
});

// Boot
populatePresets();
