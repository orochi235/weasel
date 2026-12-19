---
'@weasel-js/svg': patch
---

Two equal `keyPoints` in a row hold an `<animateMotion>` at that point until the second's time, rather than moving it on early.

<!-- entry: fix -->
