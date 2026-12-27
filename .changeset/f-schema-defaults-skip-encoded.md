---
'@weasel-js/labkit': patch
---

`f.schema(nodes).defaults()` leaves out a leaf with an `encoding`, as `f.prefs` does. Its default is the option its row shows, not a value it stores.

<!-- entry: fix -->
