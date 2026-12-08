---
'@weasel-js/geom': minor
---

`pathMapFor(from, to)` finds the affine map taking one path onto another drawn by the same commands, and `isPathMove` says whether that map is a plain move.

A move comes back as `[1, 0, 0, 1, dx, dy]` exactly, so something measured from `from` can be shifted onto `to` rather than measured again.

<!-- entry: api -->
