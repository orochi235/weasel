---
'@weasel-js/history': major
---

`History.serialize` with a journal open saves exactly what committing it would record: a keyed session folds into the entry it continues, and branches and entries past `historyLimit` are evicted as a commit evicts them.

A fractional `historyLimit` keeps the whole entries under it, so saving with a journal open no longer throws.

<!-- entry: fix data -->
