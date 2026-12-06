---
'@weasel-js/svg': patch
---

`serializeSvg`'s automatic `viewBox` takes in each line `textLayout` lays live text out into, so an unwrapped line running past its box is no longer cropped.

<!-- entry: fix data -->
