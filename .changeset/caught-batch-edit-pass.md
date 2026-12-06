---
'@weasel-js/core': patch
---

An edit pass no longer hears the writes of an inner `applyBatch` that threw and was caught inside a `scene.batch`; they were rolled back.

<!-- entry: fix -->
