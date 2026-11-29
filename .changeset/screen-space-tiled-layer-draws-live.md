---
'@weasel-js/core': patch
---

A screen-space layer that sets `tiles` draws live with one development warning, whether or not the canvas has a tile host, instead of painting nothing and reporting an error every frame.

<!-- entry: fix behavior -->
