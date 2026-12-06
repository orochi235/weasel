---
'@weasel-js/svg': patch
---

`parseSvg` leaves out, with a warning, a SMIL animation whose `from` it cannot read, rather than starting it from the element's own value.

<!-- entry: fix -->
