---
'@weasel-js/devtools': patch
---

The devtools panel shows an object's enumerable symbol keys. `serialize` writes them under `$symbols`, as `[symbol, value]` pairs, and counts them in `$more` when they are cut.

<!-- entry: fix -->
