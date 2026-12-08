---
'@weasel-js/renderer': patch
---

`vignette({ feather: 0 })` draws a hard edge on every GPU, where its falloff was undefined.

<!-- entry: fix visual -->
