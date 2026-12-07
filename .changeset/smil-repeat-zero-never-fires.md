---
'@weasel-js/svg': patch
---

`parseSvg` leaves out, warned, a SMIL animation that begins at another's `repeat(0)`, an event that never fires.

<!-- entry: fix -->
