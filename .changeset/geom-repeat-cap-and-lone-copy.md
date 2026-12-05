---
'@weasel-js/geom': patch
---

`stationsAlongPath`, and so `repeatAlongPath` and the `repeatAlong` effect, keeps the copies of a run cut at `MAX_COPIES` where the whole run would have put them under any `align`, where a centered or end-aligned cut run slid toward the end. A lone copy wider than its open path sits at the path's middle, as several such copies already did, where it hung off the path's end.

<!-- entry: fix -->
