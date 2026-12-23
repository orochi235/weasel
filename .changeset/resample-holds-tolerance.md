---
"@weasel-js/geom": patch
---

`resamplePath` holds every piece within its `tolerance`, splitting a piece at a corner inside it where halving would never land, rather than giving up after six halvings.

<!-- entry: fix -->
