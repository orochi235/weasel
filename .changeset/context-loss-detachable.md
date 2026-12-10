---
'@weasel-js/renderer': patch
---

A renderer whose canvas can add event listeners but not remove them no longer watches it for context loss, so disposing it does not throw and leave its listeners behind.

<!-- entry: fix -->
