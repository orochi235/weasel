---
'@weasel-js/core': patch
---

A render worker's pending snapshots and id reads still resolve when a frame-loop listener throws as the worker's requests are answered.

<!-- entry: fix -->
