---
'@weasel-js/prefs': patch
---

Reopening a schema draft no longer renames `precision` to `places` in a leaf's own data, such as its `meta`; only its `unit` is upgraded.

<!-- entry: fix data -->
