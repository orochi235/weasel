---
'@weasel-js/geom': major
---

An edit that draws a segment between an `onPath` constraint's two anchors no longer brings that constraint into force

The constraint failed before the edit, since no segment joined its anchors, so `constrainPathsEdit` leaves it out of the solve and reports it.

<!-- entry: fix -->
