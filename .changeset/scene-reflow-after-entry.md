---
"@weasel-js/core": patch
---

`scene.onReflow` hears a batch's or an `untracked` run's arrangement once the edit has landed in history, so a listener sees the new undo entry and an edit it makes is arranged as one of its own.

<!-- entry: fix -->
