---
'@weasel-js/routing': patch
---

A drag that commits no edit of its own is not held as the last operation when a command pushed an entry while it was down, so adjusting it can no longer undo that command.

<!-- entry: fix -->
