---
'@weasel-js/geom': patch
'@weasel-js/path-tools': patch
---

A smooth anchor's handle frozen by both handle locks leaves the opposite handle where it was

`moveHandleTo` leaves a smooth anchor alone when the handle is sent exactly where it already is.

<!-- entry: fix -->
