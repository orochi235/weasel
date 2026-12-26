---
'@weasel-js/labkit': patch
---

Another tab's saved undo reaching a scene trial while a scene journal is open waits for the journal to close, instead of clearing the trial's undo; a commit meanwhile keeps the local undo.

<!-- entry: fix -->
