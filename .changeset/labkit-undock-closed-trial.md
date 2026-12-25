---
'@weasel-js/labkit': patch
---

The lab store's `undockPanel` does nothing for a trial that is not open, so a callback held past a trial's close leaves no orphan panel behind.

<!-- entry: fix -->
