---
'@weasel-js/ui': patch
---

The map editor holds back a key starting with `$`, as it does an empty or repeated one, so a map setting can't be given keys a store reads as a split value.

<!-- entry: fix -->
