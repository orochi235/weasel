---
'@weasel-js/geom': patch
---

An open end whose last segment has no extent (a doubled end anchor) takes its heading from the segment before it, so `pathEndFrame`, `openPathEnds`, `tugPathEnd`, and `reachToMeet` treat it as an end that can grow, where it had no direction and could not be tugged.

<!-- entry: fix -->
