---
'@weasel-js/prefs': patch
---

Reopening a schema draft no longer renames `precision` to `places` in data a leaf holds under a `unit` key, such as in its `meta`; only a leaf's own `unit` is upgraded.

<!-- entry: fix data -->
