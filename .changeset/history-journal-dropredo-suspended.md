---
'@weasel-js/history': minor
---

`Journal.dropRedo` runs on a suspended journal, so a change made over it can drop what it would redo once resumed; it throws only once the journal is closed.

<!-- entry: behavior api -->
