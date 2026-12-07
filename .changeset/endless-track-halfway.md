---
'@weasel-js/quantity': patch
---

`endlessTrack`'s `fromTrack` reads a position exactly halfway to an infinity stop as infinity when the halfway point is a decimal such as `0.15`.

<!-- entry: fix -->
