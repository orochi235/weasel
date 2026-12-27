---
'@weasel-js/labkit': patch
---

A lite loupe outside a lab is no longer cut off by a clip, containment, or transform around its host

The lens is shown in the browser's top layer, still inside the nearest themed element, so it also keeps that element's
density. Over a themed canvas it carries every `data-wzl-*` attribute the canvas has.

<!-- entry: fix -->
