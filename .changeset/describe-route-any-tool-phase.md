---
'@weasel-js/gestures': patch
---

`describeRoute` reads `[*:initial]` as "while no tool is mid-gesture", and leaves the phase out of a route that fires in every phase, such as `[*:*]`.

<!-- entry: fix -->
