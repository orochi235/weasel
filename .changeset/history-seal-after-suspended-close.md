---
'@weasel-js/history': patch
---

Cancelling or committing a journal that was suspended now ends the parent history's coalescing run, so a later edit no longer merges into an entry pushed while the journal was suspended.

<!-- entry: fix -->
