---
"@weasel-js/core": patch
---

Reordering children through a scene adapter moves only the siblings that have to move, so sending an unlocked node past a locked sibling works instead of throwing.

<!-- entry: fix -->
