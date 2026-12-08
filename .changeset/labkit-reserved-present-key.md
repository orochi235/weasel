---
'@weasel-js/labkit': patch
---

`<Lab>` throws a `RangeError` for a `storageKey` ending in `:present`, the suffix a stored lab keeps its presentation under, so a presentation can no longer replace another lab's saved trials.

<!-- entry: fix -->
