---
'@weasel-js/geom': patch
---

`measurePath`'s `keepCorners` keeps every authored vertex where the path turns as a corner, however short its edges, and never a vertex flattening made inside a curve.

A polyline of short straight edges now keeps every join, so `bendAlongPath`, `pathShape`, and anything else bent along it turn sharply there rather than easing round.

<!-- entry: fix behavior -->
