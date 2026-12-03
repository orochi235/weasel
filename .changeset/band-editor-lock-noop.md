---
'@weasel-js/ui': patch
---

BandEditor's `l` key sends no `onChange` when `selectedIndex` names no band, since nothing was locked.

<!-- entry: fix -->
