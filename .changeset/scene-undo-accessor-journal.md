---
"@weasel-js/core": patch
---

`scene.undo()` and `scene.redo()` step a journal installed through `setActiveJournalAccessor` without recording the replayed edits again, and tell the scene's subscribers.

<!-- entry: fix -->
