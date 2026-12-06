---
'@weasel-js/labkit': patch
---

A trial's saved undo history has its configs migrated, filled, and repaired with the trial's own when it loads, or when its instrument arrives later, so Undo after an instrument's config migration no longer writes back a config in the old shape.

<!-- entry: fix -->
