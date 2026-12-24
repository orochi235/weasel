---
'@weasel-js/editing': patch
---

A move an insert refuses for a non-finite point leaves `ctx.current` at the last accepted one, for the release behaviors to read.

<!-- entry: fix -->
