---
'@weasel-js/svg': patch
---

An escaped pseudo-class name in an imported stylesheet, such as `:w\68 ere(rect)`, weighs in the cascade as the name it spells, so that `:where()` adds nothing.

<!-- entry: fix -->
