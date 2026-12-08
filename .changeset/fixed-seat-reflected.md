---
'@weasel-js/gestures': patch
---

A drag ghost inside a reflected host, such as one with `transform: scaleX(-1)`, follows the pointer rather than landing mirrored about it: `fixedSeat` answers a negative scale on a reflected axis.

<!-- entry: fix -->
