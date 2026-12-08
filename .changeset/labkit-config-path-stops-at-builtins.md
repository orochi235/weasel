---
'@weasel-js/labkit': patch
---

A typed labkit config path stops at a `Date`, `Map`, `Set`, or `RegExp`, which a write replaces whole, so `setConfig('when.getTime', …)` no longer type-checks.

<!-- entry: fix -->
