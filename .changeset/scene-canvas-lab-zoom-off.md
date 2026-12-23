---
'@weasel-js/labkit': patch
---

The lab's zoom buttons and keys leave a `TrialSceneCanvas` with `viewport.zoom: false` at its scale, as the canvas's own do.

To let the lab zoom a canvas whose wheel and keys do not, leave `viewport.zoom` on and set `actions: { 'viewport.zoom': null }`.

<!-- entry: fix behavior -->
