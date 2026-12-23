---
"@weasel-js/geom": patch
---

`joinPaths` keeps a part's explicit `openFill` when the other parts only inherit a default that agrees with it, whichever order they come in.

<!-- entry: fix -->
