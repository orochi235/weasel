---
'@weasel-js/theme': patch
---

`colorAt` and `colorCssAt` throw on a ramp with no steps, as on an empty color list. They named `--wzl-<ramp>-undefined`.

<!-- entry: fix -->
