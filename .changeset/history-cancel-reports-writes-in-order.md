---
'@weasel-js/history': patch
---

A journal's cancel tells its observers what it took back in the order it did, so replaying their `applied` ends where the cancel ended, even when a journal inside it and the outer one wrote in turn.

<!-- entry: fix -->
