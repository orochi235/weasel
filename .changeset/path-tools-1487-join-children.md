---
"@weasel-js/path-tools": patch
---

Join keeps the second path's children, and a live effect that read that path reads the joined one.

It is disabled where the effect cannot, and while either path is locked.

<!-- entry: fix -->
