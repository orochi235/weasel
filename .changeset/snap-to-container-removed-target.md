---
'@weasel-js/editing': patch
---

`snapToContainer` lets go of a container removed while the pointer rested over it, so the release falls to the move's other drops instead of reparenting into a deleted node

<!-- entry: fix -->
