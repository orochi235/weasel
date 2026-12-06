---
'@weasel-js/svg': patch
---

`parseSvg` warns and leaves out SMIL `keyTimes` that do not start at 0, rise, and end at 1 where the values interpolate.

<!-- entry: fix -->
