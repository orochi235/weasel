---
'@weasel-js/ui': patch
---

Changing only a solid paint's color in `PaintInput` keeps its opacity exactly, so an opacity finer than a whole percent no longer rounds, to zero at worst.

<!-- entry: fix -->
