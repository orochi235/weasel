---
'@weasel-js/renderer': patch
---

`warmPaintKinds` rejects for a kind whose loader was disposed while it loaded and that nothing else registers, rather than resolving with the kind missing.

<!-- entry: fix -->
