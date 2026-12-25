---
'@weasel-js/export': patch
---

`exportRegions` and `exportPages` take options typed as a format's own interface, such as a `PngExportOptions` variable, which TypeScript refused before

<!-- entry: fix -->
