---
'@weasel-js/theme': patch
---

`colorAt` and `colorCssAt` on a ramp with no steps throw, as they do for an empty color list, rather than naming the custom property `--wzl-<ramp>-undefined`.

<!-- entry: fix -->
