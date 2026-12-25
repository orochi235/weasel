---
'@weasel-js/ui-input': major
---

`rovingGridTarget` and `tileKey` answer null, as documented, for a key that leaves focus where it is: Right or Left on a grid's only enabled item, Home on the first, End on the last.

A caller that read the old non-null answer as "focus moved" now gets null for these keys; treat null as "stay where you are".

<!-- entry: breaking fix -->
