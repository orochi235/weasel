---
'@weasel-js/svg': patch
---

`parseSvg` leaves out, with a warning, a SMIL animation whose `keyTimes` do not start at 0, rise, and end at 1 where its values interpolate, rather than throwing on one cut short.

<!-- entry: fix -->
