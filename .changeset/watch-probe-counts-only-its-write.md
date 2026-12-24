---
'@weasel-js/forge': patch
---

The watch probe counts only a file event that follows its own write, so a watcher that reports as it starts no longer hides a silent one.

<!-- entry: fix -->
