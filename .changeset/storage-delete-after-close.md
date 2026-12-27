---
'@weasel-js/storage': patch
---

Deleting a record a closed cache does not hold makes its `flush` resolve false, as any other write after `close` does.

<!-- entry: fix -->
