---
'@weasel-js/routing': minor
---

A last-operation panel change to a tool's run is kept in that tool's options, even after a later run of the same action by another tool or a refresh of the tool definitions.

`ActionTuning` takes `bindKeep()`, called as the panel takes a run: the `keep` that run's later changes go to, or `null` to keep nothing of it.

<!-- entry: fix api -->
