---
'@weasel-js/ui-input': patch
---

`rovingGridTarget` and `tileKey` answer null, as documented, for a key that leaves focus where it is: Right or Left on a grid's only enabled item, Home on the first, End on the last.

<!-- entry: fix -->
