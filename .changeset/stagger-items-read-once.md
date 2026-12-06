---
'@weasel-js/animator': patch
---

A stagger reads its items once as it starts: over a sparse array it runs the items present and ends when they do, and an item that changes the array no longer leaves it waiting forever.

<!-- entry: fix -->
