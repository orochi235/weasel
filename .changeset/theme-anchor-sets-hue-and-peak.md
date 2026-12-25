---
"@weasel-js/theme": minor
---

`anchorSetsHueAndPeak` from `@weasel-js/theme/engine` says whether a lightness ramp's anchors leave its `hue` and `peak` unused.

It is true once one anchor is an opaque color with chroma; none, or only white, black and grays, leaves both in use, as `lightnessRamp` reads them.

<!-- entry: api -->
