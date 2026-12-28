---
"@weasel-js/geom": patch
---

A trim or length query paced by anchor gives every drawn segment an equal share, one drawn straight after a `Z` included. `lengthAtSegmentFraction` and `LengthTable.segments` count the path's segments rather than its anchor numbers.

<!-- entry: fix -->
