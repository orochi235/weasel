---
'@weasel-js/routing': patch
---

`useCommand` accepts key bindings whose params hold an object that refers back to itself, and forwards it to the command, rather than overflowing the stack on render.

<!-- entry: fix -->
