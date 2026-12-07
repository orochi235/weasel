---
'@weasel-js/ui-input': patch
---

An edit of a `createEachSelectionModel` selection leaves alone an index past its items, rather than throwing, when the list shrinks during the edit.

<!-- entry: fix -->
