---
'@weasel-js/renderer': patch
---

`renderIds` reports no id where a `destination-out` or `destination-in` group erased what was beneath it, and never reports the erasing group's own id.

<!-- entry: fix -->
