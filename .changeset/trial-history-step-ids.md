---
'@weasel-js/labkit': minor
---

A new step on an instrument's own history drops what the marks could redo even when it shares a millisecond with the step before it.

`TrialHistorySource` takes optional `undoId()` and `redoId()`, naming the step on top of each stack apart from when it was recorded; `trialHistoryOf` and the scene's history answer them with entry ids. A source without them is still told apart by its stamps, so two of its steps in one millisecond read as one.

<!-- entry: fix api -->
