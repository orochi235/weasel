---
"@weasel-js/core": patch
---

A tiled layer configured with `parallax: { pan: 1 }` stays tiled under a clip or copy from a layer with no parallax, since both follow the camera exactly.

<!-- entry: fix perf -->
