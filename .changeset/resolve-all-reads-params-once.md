---
'@weasel-js/routing': patch
---

`resolveAll` reads a binding's params function at most once, and never for a binding below the winner

<!-- entry: fix -->
