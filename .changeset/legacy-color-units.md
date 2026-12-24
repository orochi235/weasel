---
'@weasel-js/paint': patch
---

`rgb()` and `hsl()` with commas are held to CSS's units for that form, so `rgb(100%, 0, 0)` and `hsl(0, 100, 50)` are refused.

<!-- entry: fix -->
