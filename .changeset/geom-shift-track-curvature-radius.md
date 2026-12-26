---
"@weasel-js/geom": major
---

`shiftTrack` returns null once a shift reaches a shape's radius of curvature exactly, on an ellipse or a path's curves as on an arc.

A shift of exactly b² / a into an ellipse, which used to give a track with a stationary point, now gives null.

<!-- entry: breaking fix -->
