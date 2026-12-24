---
"@weasel-js/renderer": patch
---

WGSL sampler arrays need slot zero and a higher slot. A declared texture keeps its own name and accepts only index zero.

<!-- entry: rank=10 fix -->
