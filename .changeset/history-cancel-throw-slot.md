---
'@weasel-js/history': patch
---

When `Journal.cancel` throws while cancelling a suspended journal opened inside it, the enclosing journal now refuses edits while that inner journal is left active.

<!-- entry: fix -->
