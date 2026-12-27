# Bundled third-party libraries

These files are served from this site so the PDF tools never contact a third-party CDN.

| Library | Version | License | Path |
|---|---|---|---|
| pdf.js (legacy build) | 6.2.108 | Apache-2.0 | `vendor/pdfjs/` |
| pdf-lib | 1.17.1 | MIT | `vendor/pdf-lib/` |

To update: replace the files with the same-named files from the npm packages `pdfjs-dist` (`legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs`) and `pdf-lib` (`dist/pdf-lib.min.js`).
