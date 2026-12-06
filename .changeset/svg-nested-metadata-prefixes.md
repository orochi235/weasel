---
'@weasel-js/svg': patch
---

`serializeSvg` leaves out an attribute or element nested in metadata whose namespace it was not given, which it wrote with an unbound prefix that made the whole document unreadable.

<!-- entry: fix data -->
