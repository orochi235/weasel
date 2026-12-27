---
'@weasel-js/storage': patch
---

A record cache in a tab that was suspended takes another tab's change at once when its own write is more than 30 seconds old.

<!-- entry: fix -->
