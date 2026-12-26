---
'@weasel-js/history': patch
---

A committed journal lets go of its own entries, as a canceled one does: `entries()` on its handle is empty, and its undone edits are no longer held.

<!-- entry: fix -->
