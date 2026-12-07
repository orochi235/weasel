---
'@weasel-js/routing': patch
---

`toolIdsOf`, `toolStacksOf`, and `withoutTools` throw an error naming the cycle (`"a" → "b" → "a"`) for a tool set that holds itself through another, rather than overflowing the stack.

<!-- entry: fix -->
