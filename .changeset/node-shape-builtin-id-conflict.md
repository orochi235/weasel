---
'@weasel-js/core': patch
---

`registerNodeShape` throws for a painter under the id of a kit built-in (`kit:path`, `kit:rect-fallback`, …) unless `replace` is set, as it already did for an id another registration holds.

<!-- entry: fix -->
