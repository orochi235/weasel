---
'@weasel-js/storage': patch
---

The localStorage, sessionStorage, and URL fragment adapters forget a record's data-loss warning once it is deleted or holds a value JSON keeps, so deleted records no longer use memory; a later lossy value warns again.

<!-- entry: fix -->
