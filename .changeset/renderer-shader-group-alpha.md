---
'@weasel-js/renderer': patch
---

A custom shader command takes its enclosing groups' `alpha` and `colorMatrix`, so it fades and recolors with them as every other draw does, whether or not the group is isolated.

<!-- entry: fix visual -->
