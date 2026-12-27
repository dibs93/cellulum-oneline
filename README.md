# onEline

Free, zero-upload browser tools by Cellulum: exam photo / signature / PDF resizer, PDF toolkit, and a GST invoice + UPI QR maker.
Live at **https://oneline.cellulum.in**

Everything runs in the visitor's browser. Files and invoice data are never uploaded.

## Project structure

```
index.html, exam-resizer.html, pdf-toolkit.html, gst-invoice.html   Tool pages
about.html, contact.html, privacy-policy.html, terms.html           Info and legal pages
css/shared.css                                                       All styles (dark and light themes)
js/exam-resizer.js | pdf-toolkit.js | gst-invoice.js                 Tool logic (no build step)
js/theme.js | adsense.js                                             Theme toggle, AdSense loader
vendor/                                                              Bundled pdf.js and pdf-lib (with licenses)
sitemap.xml, robots.txt, site.webmanifest, vercel.json               SEO, PWA and hosting config
```

There is no build step and no package manager: this is plain HTML, CSS and JavaScript.

## Run locally

`vercel.json` enables clean URLs (`/exam-resizer` instead of `/exam-resizer.html`), so the closest local match is:

```bash
npx vercel dev
```

A plain static server also works if you open the `.html` URLs directly:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000/index.html
```

## Deploy (GitHub + Vercel)

1. Push this folder to a GitHub repository.
2. In Vercel choose **Add New > Project**, import the repository.
3. Framework Preset: **Other**. Build Command: *(empty)*. Output Directory: *(empty / root)*.
4. Add the domain `oneline.cellulum.in` under **Settings > Domains** and create the CNAME record Vercel shows.
5. After deploy, submit `https://oneline.cellulum.in/sitemap.xml` in Google Search Console.

## AdSense

- `js/adsense.js` loads ads only on `oneline.cellulum.in`.
- Paste your numeric ad-unit IDs into `AD_SLOTS` in that file. Empty slots stay hidden.
- Keep `ads.txt` on the **root domain** (`cellulum.in`) only. Do not add one here.
- Enable Google's consent message (AdSense > Privacy & messaging) for EEA, UK and Swiss visitors. The privacy policy describes this.

## Maintaining exam presets

Presets live at the top of `js/exam-resizer.js` and the summary table in `exam-resizer.html`.
Exam bodies change limits between cycles. Re-check the official notification each cycle and update both places, plus the year labels.

## Third-party code

`vendor/` contains pdf.js (Apache-2.0) and pdf-lib (MIT). See `vendor/README.md`. The UPI QR code uses `qrcodejs` (MIT) loaded on demand from cdnjs.


## Version 3 merge notes

Version 3 uses the RELEASE package as its base because it retains the bundled local PDF.js/pdf-lib engines,
the more complete GST invoice workflow and validation, image downscaling protections, asynchronous render
protection, and the fuller PWA/deployment configuration.

Selected V2 refinements merged into Version 3:
- JPEG minimum-size padding now targets up to 2% above the requested minimum, while respecting the
  RELEASE package's stricter maximum-size limit.
- PDF photo-sheet rendering explicitly enables high-quality canvas image smoothing.

Not adopted from V2:
- CDN-only PDF dependencies (the local vendor libraries are retained).
- Simplified GST functionality and reduced validation.
- Removal of the image render token and step-down downscaling.
- Immediate object-URL revocation and reduced deployment/PWA configuration.

Validation note: JavaScript syntax and package integrity are checked during the build. Browser-level
functional testing on real sample files is still required before production deployment.
