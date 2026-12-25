---
'@weasel-js/labkit': patch
---

Of several open lightboxes, the one on top alone takes focus, hears Escape and makes the page inert, and one inside another is on top even when both mount open

A lightbox opened beside an open one is no longer left inert by it, closing the top one hands focus and inertness to the one beneath, and a layer two lightboxes share stays lifted until both have closed.

<!-- entry: fix -->
