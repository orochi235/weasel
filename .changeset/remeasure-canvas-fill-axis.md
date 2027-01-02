---
"@weasel-js/core": patch
"@weasel-js/routing": minor
---

Canvas resize callbacks and drawing use the measured size of the current layout when a dimension switches to fill.

`useElementSize` accepts a `layoutKey` that changes with the caller's layout constraints and triggers a fresh measurement.

<!-- entry: fix api -->
