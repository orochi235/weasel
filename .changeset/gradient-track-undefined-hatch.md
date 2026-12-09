---
'@weasel-js/ui': patch
---

`paintGradientTrack` takes a `hatch` option set to `undefined` at its default, so the track still paints its hatching rather than nothing.

<!-- entry: fix -->
