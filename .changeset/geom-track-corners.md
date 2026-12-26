---
"@weasel-js/geom": minor
---

Track shapes report their corners: `TrackShape.corners`, each a `TrackCorner` with its fraction and the stations arriving and leaving.

A path shape lists every authored vertex where its heading jumps, a closed path's seam at f = 1 among them; slices and runs carry the corners inside their stretch, in their own fractions.

<!-- entry: new api -->
