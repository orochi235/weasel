---
'@weasel-js/geom': patch
---

`poiseLines` leaves out a segment whose handles' offsets cancel, such as a symmetric S-curve, whose grip no scale could move. `equalizeSegmentHandles` uses the corner where the handle lines cross only when it lies at or past both handle tips, as documented, and otherwise gives both handles their mean length.

<!-- entry: fix -->
