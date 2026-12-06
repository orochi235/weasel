---
'@weasel-js/svg': patch
---

`parseSvg` leaves a `<tspan>` under `display: none` out of its text, and its characters take no place in the positions around it.

<!-- entry: fix visual -->
