---
'@weasel-js/labkit': patch
---

`usePersistedState` keeps a value set to `undefined`, across a reload too, rather than going back to its initial value.

<!-- entry: fix data -->
