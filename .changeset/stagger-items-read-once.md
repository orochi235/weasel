---
'@weasel-js/animator': patch
---

A stagger reads its items once as it starts. Over a sparse array it runs the items present and ends with them, and an item that changes the array no longer leaves it waiting forever.

<!-- entry: fix -->
