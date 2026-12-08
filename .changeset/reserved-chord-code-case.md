---
'@weasel-js/routing': patch
---

`browserReservedChord` reads a binding's physical `code` exactly as keys match it, so a miscased code such as `keyr` no longer reports a conflict it cannot fire on.

<!-- entry: fix -->
