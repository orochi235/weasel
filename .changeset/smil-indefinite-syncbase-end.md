---
'@weasel-js/svg': patch
---

`parseSvg` leaves out, warned, a SMIL animation that begins at the end of one that never ends, rather than scheduling it at infinity.

<!-- entry: fix -->
