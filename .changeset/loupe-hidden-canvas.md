---
'@weasel-js/labkit': patch
---

A loupe's Pixels source shows and picks nothing from a canvas that is `visibility: hidden`, inside a `content-visibility: hidden` element, or in a hidden iframe, as it already did for one under `display: none`.

<!-- entry: fix -->
