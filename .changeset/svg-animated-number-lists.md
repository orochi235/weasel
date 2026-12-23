---
'@weasel-js/svg': patch
---

`parseSvg` rejects an animation value with an empty list entry, such as `20,,10`, as SVG does.

<!-- entry: fix -->
