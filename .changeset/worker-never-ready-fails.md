---
'@weasel-js/core': patch
---

A render worker that never says it is ready fails as `unresponsive` after the timeout and an unanswered ping, even while its canvas is hidden or unsized and sends no frame

<!-- entry: fix -->
