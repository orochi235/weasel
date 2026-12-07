---
'@weasel-js/routing': patch
---

Two held keys dispatched with an empty `code` hold separately, each keyed by its `key`, so releasing one no longer ends the other.

<!-- entry: fix -->
