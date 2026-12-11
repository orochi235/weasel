---
'@weasel-js/audio': patch
---

A graph connection whose node refuses to be wired throws from `connect` and leaves no edge behind, so `settled`, `disconnect`, and a later `connect` work as before.

<!-- entry: fix -->
