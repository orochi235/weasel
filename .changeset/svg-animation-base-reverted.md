---
'@weasel-js/svg': patch
---

A CSS animation imported by `parseSvg` starts from a property's initial value where author CSS sets it to `revert`, not from the presentation attribute it reverts.

<!-- entry: fix -->
