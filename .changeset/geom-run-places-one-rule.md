---
"@weasel-js/geom": major
---

`runPlaces` and `placeAlongRun` lay a sequence back by `offset` whether or not it fits, and clip each item by where it lies.

A sequence that fits its run used to ignore `offset`; it now moves back by it as an overflowing one does, so a caller that passed a scroll offset for a fitting row should pass 0 there. A total within rounding of the room counts as fitting, and an item a negative gap pushes past an end is marked clipped.

<!-- entry: breaking fix -->
