---
'@weasel-js/audio': patch
---

`createBusGraph` refuses a bad `fadeMs` before connecting anything, so a refused call leaves no master wired to the destination.

<!-- entry: fix -->
