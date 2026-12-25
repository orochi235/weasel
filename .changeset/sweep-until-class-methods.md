---
'@weasel-js/ui-input': patch
---

`sweepUntil` over a class-based `Sweep` calls its `at`, `label`, and `key` on the sweep itself, so methods that read its own fields work through the limited sweep.

<!-- entry: fix -->
