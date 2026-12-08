---
'@weasel-js/renderer': patch
---

On WebGPU, a custom vertex with `w` other than 1 lands where its viewport asks when the viewport reaches past the target.

<!-- entry: fix visual -->
