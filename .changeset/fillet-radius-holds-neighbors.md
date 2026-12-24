---
"@weasel-js/path-tools": patch
---

Setting a corner's radius draws the radius asked for, and leaves the size of every corner not selected alone. A crowded neighbor that stores a larger radius than it draws has it lowered to the one drawn where it would otherwise grow.

<!-- entry: fix data -->
