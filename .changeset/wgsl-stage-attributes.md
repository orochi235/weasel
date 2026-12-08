---
'@weasel-js/renderer': patch
---

A whole WGSL module whose entry point has another attribute after its stage, as in `@vertex @diagnostic(…) fn`, registers as written.

<!-- entry: fix -->
