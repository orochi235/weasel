---
'@weasel-js/labkit': patch
---

A `<LensOverlay>` outside a lab keeps showing what lies under its reticles as the page scrolls or resizes

`useLensRemeasure` no longer calls `rerender` on a scroll or resize of the page, since the overlay renders itself then.

<!-- entry: fix -->
