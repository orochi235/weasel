---
'@weasel-js/labkit': patch
---

An instrument history without step stamps is saved at every step, a second one that leaves Undo available included.

A history with `serialize` must notify its subscribers on each step, as the `TrialHistorySource.subscribe` doc now says.

<!-- entry: fix data -->
