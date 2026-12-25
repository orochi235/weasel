---
"@weasel-js/svg": patch
---

SVG export writes a gradient stop whose `offset` is not finite at the place it is drawn, spread evenly between its neighbors.

<!-- entry: fix data -->
