---
'@weasel-js/registry': patch
---

`hasOwnKey` narrows a string naming a numeric key to its string form (`'0'`), as the value really is, rather than to the number.

<!-- entry: fix -->
