---
"@weasel-js/brush": patch
---

`shareBrushSize` shares a brush size declared inside a group (`size.option: 'tip.radius'`), and refuses one in world units under `BRUSH_SIZE_PX` as it does at the top level.

<!-- entry: fix -->
