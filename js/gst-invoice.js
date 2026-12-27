/**
 * onEline Phase 3 — Zero-Upload GST Invoice & UPI QR Maker
 */

const STATES = [
  ["01", "Jammu & Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"],
  ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"],
  ["09", "Uttar Pradesh"], ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"],
  ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"], ["16", "Tripura"],
  ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"], ["20", "Jharkhand"],
  ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"], ["32", "Kerala"],
  ["26", "Dadra & Nagar Haveli and Daman & Diu"], ["31", "Lakshadweep"],
  ["33", "Tamil Nadu"], ["34", "Puducherry"], ["35", "Andaman & Nicobar Islands"], ["36", "Telangana"],
  ["37", "Andhra Pradesh"], ["38", "Ladakh"], ["97", "Other Territory"]
];

const PROFILE_KEY = "oneline_gst_seller_profile";

/* ---------- Small helpers ---------- */

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function escHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Local calendar date (not UTC) so invoices made after midnight IST get the right date.
function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

function gstinChecksumOk(g) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GSTIN_CHARS.indexOf(g[i]);
    const prod = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36] === g[14];
}

function checkGstin(value, stateCode, stateName) {
  const v = String(value || "").trim().toUpperCase();
  if (!v) return { level: "", msg: "" };
  if (v.length !== 15 || !GSTIN_RE.test(v)) return { level: "warn", msg: "A GSTIN has 15 characters, e.g. 19ABCDE1234F1Z5." };
  if (!gstinChecksumOk(v)) return { level: "warn", msg: "GSTIN checksum does not match. Please re-check the last character." };
  if (v.slice(0, 2) !== stateCode) return { level: "warn", msg: `GSTIN starts with state code ${v.slice(0, 2)}, but the selected state is ${stateName} (${stateCode}).` };
  return { level: "ok", msg: "GSTIN format looks valid." };
}

function attachHint(inputEl) {
  const hint = document.createElement("small");
  hint.className = "field-hint";
  hint.setAttribute("aria-live", "polite");
  inputEl.insertAdjacentElement("afterend", hint);
  return hint;
}

function setHint(hintEl, res) {
  hintEl.textContent = res.msg;
  hintEl.className = "field-hint" + (res.level ? " " + res.level : "");
}


const docTypeEl = document.getElementById("doc-type");
const invNoEl = document.getElementById("inv-no");
const invDateEl = document.getElementById("inv-date");
const sellerNameEl = document.getElementById("seller-name");
const sellerGstinEl = document.getElementById("seller-gstin");
const sellerAddrEl = document.getElementById("seller-addr");
const sellerStateEl = document.getElementById("seller-state");
const sellerUpiEl = document.getElementById("seller-upi");
const buyerNameEl = document.getElementById("buyer-name");
const buyerGstinEl = document.getElementById("buyer-gstin");
const buyerAddrEl = document.getElementById("buyer-addr");
const buyerStateEl = document.getElementById("buyer-state");
const discountEl = document.getElementById("inv-discount");
const shippingEl = document.getElementById("inv-shipping");
const roundEl = document.getElementById("inv-round");
const notesEl = document.getElementById("inv-notes");
const shipGstEl = document.getElementById("inv-ship-gst");
const rcmEl = document.getElementById("inv-rcm");
const btnForgetProfile = document.getElementById("btn-forget-profile");
const sellerGstinHint = attachHint(sellerGstinEl);
const buyerGstinHint = attachHint(buyerGstinEl);
const sellerUpiHint = attachHint(sellerUpiEl);

const itemRowsEl = document.getElementById("item-rows");
const btnAddItem = document.getElementById("btn-add-item");
const btnSaveProfile = document.getElementById("btn-save-profile");
const btnCopyUpi = document.getElementById("btn-copy-upi");
const btnPrint = document.getElementById("btn-print-inv");

let items = [
  { desc: "Consulting / Technical Service", hsn: "9983", qty: 1, unit: "OTH", rate: 1000, gst: 18 }
];

let lastUpiUri = "";
let qrLibLoading = null;

function populateStates() {
  [sellerStateEl, buyerStateEl].forEach((sel) => {
    sel.innerHTML = "";
    [...STATES].sort((x, y) => Number(x[0]) - Number(y[0])).forEach(([code, name]) => {
      const opt = document.createElement("option");
      opt.value = `${code}|${name}`;
      opt.textContent = `${name} (${code})`;
      sel.appendChild(opt);
    });
    sel.value = "19|West Bengal";
  });
}

function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p.name) sellerNameEl.value = p.name;
    if (p.gstin !== undefined) sellerGstinEl.value = p.gstin;
    if (p.addr !== undefined) sellerAddrEl.value = p.addr;
    if (p.state) sellerStateEl.value = p.state;
    if (p.upi !== undefined) sellerUpiEl.value = p.upi;
  } catch (_) {}
}

function saveProfile() {
  const data = {
    name: sellerNameEl.value.trim(),
    gstin: sellerGstinEl.value.trim().toUpperCase(),
    addr: sellerAddrEl.value.trim(),
    state: sellerStateEl.value,
    upi: sellerUpiEl.value.trim()
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
    btnSaveProfile.textContent = "Saved ✓";
    setTimeout(() => (btnSaveProfile.textContent = "Save Seller Profile"), 1400);
  } catch (_) {}
}

function fmtMoney(n) {
  return Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function numberToIndianWords(num) {
  const totalPaise = Math.round(Math.abs(Number(num) || 0) * 100);
  const n = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigit = (v) => v < 20 ? a[v] : (b[Math.floor(v / 10)] + (v % 10 ? " " + a[v % 10] : ""));
  const threeDigit = (v) => {
    const h = Math.floor(v / 100);
    const r = v % 100;
    return (h ? a[h] + " Hundred" + (r ? " " : "") : "") + (r ? twoDigit(r) : "");
  };
  const upTo999 = (v) => (v >= 100 ? threeDigit(v) : twoDigit(v));

  if (n === 0 && paise === 0) return "Zero Rupees Only";
  if (n === 0) return `${twoDigit(paise)} Paise Only`;
  if (n >= 1e10) return "Amount too large to express in words";

  let rem = n;
  const crore = Math.floor(rem / 10000000); rem %= 10000000;
  const lakh = Math.floor(rem / 100000); rem %= 100000;
  const thousand = Math.floor(rem / 1000); rem %= 1000;
  const parts = [];
  if (crore) parts.push(`${upTo999(crore)} Crore`);
  if (lakh) parts.push(`${twoDigit(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigit(thousand)} Thousand`);
  if (rem) parts.push(threeDigit(rem));

  let out = parts.join(" ") + " Rupees";
  if (paise > 0) out += ` and ${twoDigit(paise)} Paise`;
  return out + " Only";
}

function ensureQrLib() {
  if (window.QRCode) return Promise.resolve();
  if (qrLibLoading) return qrLibLoading;
  qrLibLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("QR library unavailable"));
    document.head.appendChild(s);
  });
  return qrLibLoading;
}

let lastQrUri = "";

function renderQr(uri, emptyMsg) {
  const wrap = document.getElementById("p-qr-wrap");
  if (!uri) {
    lastQrUri = "";
    wrap.innerHTML = `<span style="font-size:0.62rem;color:#64748b;text-align:center;">${escHtml(emptyMsg || "Add UPI ID")}</span>`;
    return;
  }
  if (uri === lastQrUri) return;
  ensureQrLib()
    .then(() => {
      wrap.innerHTML = "";
      new window.QRCode(wrap, {
        text: uri,
        width: 82,
        height: 82,
        correctLevel: window.QRCode.CorrectLevel.M
      });
      lastQrUri = uri;
    })
    .catch(() => {
      wrap.innerHTML = '<span style="font-size:0.6rem;color:#64748b;text-align:center;">QR needs<br/>internet</span>';
    });
}

const UNITS = ["NOS", "PCS", "KGS", "GMS", "LTR", "MTR", "BOX", "SET", "HRS", "DAY", "OTH"];

function renderItemInputs() {
  itemRowsEl.innerHTML = "";
  items.forEach((it, idx) => {
    const card = document.createElement("div");
    card.className = "gst-item-card";
    card.innerHTML = `
      <div class="field desc-field">
        <label>Description</label>
        <input type="text" data-k="desc" data-i="${idx}" value="${escHtml(it.desc)}" />
      </div>
      <div class="field">
        <label>HSN/SAC</label>
        <input type="text" data-k="hsn" data-i="${idx}" value="${escHtml(it.hsn)}" inputmode="numeric" />
      </div>
      <div class="field">
        <label>Qty</label>
        <input type="number" min="0.01" step="0.01" data-k="qty" data-i="${idx}" value="${escHtml(it.qty)}" />
      </div>
      <div class="field">
        <label>Unit</label>
        <select data-k="unit" data-i="${idx}">
          ${UNITS.map((u) => `<option value="${u}" ${it.unit === u ? "selected" : ""}>${u}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Rate (&#8377;)</label>
        <input type="number" min="0" step="0.01" data-k="rate" data-i="${idx}" value="${escHtml(it.rate)}" />
      </div>
      <div class="field">
        <label>GST %</label>
        <select data-k="gst" data-i="${idx}">
          ${[0, 5, 12, 18, 28].map((r) => `<option value="${r}" ${Number(it.gst) === r ? "selected" : ""}>${r}%</option>`).join("")}
        </select>
      </div>
      <button type="button" class="btn-glass btn-sm" data-rm="${idx}" ${items.length === 1 ? "disabled" : ""} title="Remove item" aria-label="Remove item ${idx + 1}">✕</button>
    `;
    itemRowsEl.appendChild(card);
  });

  itemRowsEl.querySelectorAll("input, select").forEach((el) => {
    el.addEventListener("input", () => {
      const i = Number(el.dataset.i);
      const k = el.dataset.k;
      items[i][k] = (k === "qty" || k === "rate" || k === "gst") ? Math.max(0, Number(el.value) || 0) : el.value;
      renderPreview();
    });
  });

  itemRowsEl.querySelectorAll("button[data-rm]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (items.length <= 1) return;
      items.splice(Number(btn.dataset.rm), 1);
      renderItemInputs();
      renderPreview();
    });
  });
}

function renderPreview() {
  const docType = docTypeEl.value;
  const isGstDoc = docType !== "BILL OF SUPPLY";
  const [sCode, sName] = (sellerStateEl.value || "19|West Bengal").split("|");
  const [bCode, bName] = (buyerStateEl.value || "19|West Bengal").split("|");
  const isIntra = sCode === bCode;

  document.getElementById("p-doc-type").textContent = docType;
  document.getElementById("p-seller-name").textContent = sellerNameEl.value.trim() || "Your Business";
  document.getElementById("p-seller-addr").textContent = sellerAddrEl.value.trim();
  const sMeta = [];
  if (sellerGstinEl.value.trim()) sMeta.push(`GSTIN: ${sellerGstinEl.value.trim().toUpperCase()}`);
  sMeta.push(`State: ${sName} (${sCode})`);
  document.getElementById("p-seller-meta").textContent = sMeta.join(" • ");

  document.getElementById("p-inv-no").textContent = invNoEl.value.trim() || "INV-001";
  document.getElementById("p-inv-date").textContent = invDateEl.value || "";
  document.getElementById("p-tax-mode").textContent = isGstDoc
    ? (isIntra ? "Intra-State (CGST + SGST)" : "Inter-State (IGST)")
    : "Non-GST / Exempt";
  document.getElementById("p-rcm").textContent = isGstDoc ? `Reverse Charge: ${rcmEl.value}` : "";

  document.getElementById("p-buyer-name").textContent = buyerNameEl.value.trim() || "Walk-in / Customer";
  document.getElementById("p-buyer-addr").textContent = buyerAddrEl.value.trim();
  document.getElementById("p-buyer-meta").textContent = buyerGstinEl.value.trim()
    ? `GSTIN: ${buyerGstinEl.value.trim().toUpperCase()}`
    : "Unregistered / B2C";

  document.getElementById("p-pos-state").textContent = `${bName} (${bCode})`;
  document.getElementById("p-supply-type").textContent = isGstDoc
    ? (isIntra ? "Same State Supply" : "Inter-State Supply")
    : "Bill of Supply";

  /* ----- Calculation (all amounts rounded to paise) -----
     GST is charged on the taxable value AFTER discount, and shipping/extra charges form part of the
     taxable value. By default shipping is taxed at the highest item rate (mixed-supply rule). */
  const lines = items.map((it) => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const rate = Math.max(0, Number(it.rate) || 0);
    return { it, qty, rate, base: r2(qty * rate), gstRate: isGstDoc ? (Number(it.gst) || 0) : 0, disc: 0, taxable: 0 };
  });
  const subtotal = r2(lines.reduce((n, l) => n + l.base, 0));
  const discount = r2(Math.min(Math.max(0, Number(discountEl.value) || 0), subtotal));

  let lastIdx = -1;
  lines.forEach((l, i) => { if (l.base > 0) lastIdx = i; });
  let allocated = 0;
  lines.forEach((l, i) => {
    let d = subtotal > 0 ? r2((discount * l.base) / subtotal) : 0;
    if (i === lastIdx) d = r2(discount - allocated);
    allocated = r2(allocated + d);
    l.disc = d;
    l.taxable = r2(l.base - d);
  });

  const shipping = r2(Math.max(0, Number(shippingEl.value) || 0));
  let shipRate = 0;
  if (isGstDoc && shipping > 0) {
    shipRate = shipGstEl.value === "auto"
      ? Math.max(0, ...lines.filter((l) => l.base > 0).map((l) => l.gstRate))
      : (Number(shipGstEl.value) || 0);
  }

  const taxLines = lines.map((l) => ({ taxable: l.taxable, rate: l.gstRate }));
  if (shipping > 0) taxLines.push({ taxable: shipping, rate: shipRate });

  let cgst = 0, sgst = 0, igst = 0;
  taxLines.forEach((t) => {
    if (!isGstDoc || !t.rate) return;
    if (isIntra) {
      const half = r2((t.taxable * t.rate) / 200);
      cgst = r2(cgst + half);
      sgst = r2(sgst + half);
    } else {
      igst = r2(igst + r2((t.taxable * t.rate) / 100));
    }
  });

  const taxableTotal = r2(lines.reduce((n, l) => n + l.taxable, 0) + shipping);
  const preRound = r2(taxableTotal + cgst + sgst + igst);
  const grand = roundEl.value === "yes" ? Math.round(preRound) : preRound;
  const roundDiff = r2(grand - preRound);

  const body = document.getElementById("p-items-body");
  body.innerHTML = "";
  lines.forEach((l, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${escHtml(l.it.desc || "Item")}</td>
      <td>${escHtml(l.it.hsn || "")}</td>
      <td class="num">${l.qty} ${escHtml(l.it.unit || "")}</td>
      <td class="num">${fmtMoney(l.rate)}</td>
      <td class="num">${l.gstRate}%</td>
      <td class="num">${fmtMoney(l.base)}</td>
    `;
    body.appendChild(tr);
  });

  const set = (id, text) => { document.getElementById(id).textContent = text; };
  set("p-subtotal", `₹${fmtMoney(subtotal)}`);
  document.getElementById("row-discount").hidden = discount <= 0;
  set("p-discount", `-₹${fmtMoney(discount)}`);
  document.getElementById("row-shipping").hidden = shipping <= 0;
  set("p-shipping-label", shipRate ? `Shipping / Extra (GST ${shipRate}%)` : "Shipping / Extra");
  set("p-shipping", `₹${fmtMoney(shipping)}`);
  document.getElementById("row-taxable").hidden = !(discount > 0 || shipping > 0);
  set("p-taxable", `₹${fmtMoney(taxableTotal)}`);

  document.getElementById("row-cgst").hidden = !isGstDoc || !isIntra;
  document.getElementById("row-sgst").hidden = !isGstDoc || !isIntra;
  document.getElementById("row-igst").hidden = !isGstDoc || isIntra;
  set("p-cgst", `₹${fmtMoney(cgst)}`);
  set("p-sgst", `₹${fmtMoney(sgst)}`);
  set("p-igst", `₹${fmtMoney(igst)}`);

  document.getElementById("row-round").hidden = Math.abs(roundDiff) < 0.005;
  set("p-round", `${roundDiff >= 0 ? "+" : "-"}₹${fmtMoney(Math.abs(roundDiff))}`);

  set("p-grand", `₹${fmtMoney(grand)}`);
  set("p-amt-words", numberToIndianWords(grand));
  set("p-notes", notesEl.value.trim());

  // GSTIN + UPI validation hints (non-blocking)
  setHint(sellerGstinHint, checkGstin(sellerGstinEl.value, sCode, sName));
  setHint(buyerGstinHint, checkGstin(buyerGstinEl.value, bCode, bName));
  const upiId = sellerUpiEl.value.trim();
  const upiValid = !upiId || UPI_RE.test(upiId);
  setHint(sellerUpiHint, upiId && !upiValid
    ? { level: "warn", msg: "UPI ID should look like name@bank (e.g. shop@okaxis)." }
    : { level: "", msg: "" });

  // UPI QR link
  set("p-upi-id", upiId || "—");
  set("p-upi-amt", grand.toFixed(2));
  if (upiId && upiValid && grand > 0) {
    const pn = encodeURIComponent(sellerNameEl.value.trim() || "Merchant");
    const tn = encodeURIComponent(invNoEl.value.trim() || "Invoice");
    lastUpiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${pn}&am=${grand.toFixed(2)}&cu=INR&tn=${tn}`;
    renderQr(lastUpiUri);
  } else {
    lastUpiUri = "";
    renderQr("", upiId && !upiValid ? "Check UPI ID" : (upiId ? "Enter amount" : "Add UPI ID"));
  }
}

// Bindings
populateStates();
loadProfile();
if (!invDateEl.value) {
  invDateEl.value = todayLocal();
}
renderItemInputs();
renderPreview();

[docTypeEl, invNoEl, invDateEl, sellerNameEl, sellerGstinEl, sellerAddrEl, sellerStateEl,
  sellerUpiEl, buyerNameEl, buyerGstinEl, buyerAddrEl, buyerStateEl, discountEl, shippingEl, shipGstEl, rcmEl, roundEl, notesEl
].forEach((el) => el.addEventListener("input", renderPreview));

btnAddItem.addEventListener("click", () => {
  items.push({ desc: "", hsn: "", qty: 1, unit: "NOS", rate: 0, gst: 18 });
  renderItemInputs();
  renderPreview();
});

btnSaveProfile.addEventListener("click", saveProfile);

btnForgetProfile.addEventListener("click", () => {
  try { localStorage.removeItem(PROFILE_KEY); } catch (_) {}
  btnForgetProfile.textContent = "Cleared ✓";
  setTimeout(() => (btnForgetProfile.textContent = "Forget Saved Profile"), 1400);
});

btnCopyUpi.addEventListener("click", async () => {
  if (!lastUpiUri) return;
  try {
    await navigator.clipboard.writeText(lastUpiUri);
    btnCopyUpi.textContent = "Copied ✓";
    setTimeout(() => (btnCopyUpi.textContent = "Copy UPI Link"), 1400);
  } catch (_) {}
});

btnPrint.addEventListener("click", () => window.print());
