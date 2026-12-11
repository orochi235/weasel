---
'@weasel-js/clock': patch
---

A playing clock frozen because its only target was offscreen starts running again once that target comes to resolve to nothing, as when its ref is cleared.

<!-- entry: fix -->
