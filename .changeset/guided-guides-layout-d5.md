---
"@weasel-js/guides": patch
---

`createPerContainerStrategy` throws a `RangeError` for a `max` that is `NaN` or negative, rather than never evicting.

<!-- entry: fix behavior -->
