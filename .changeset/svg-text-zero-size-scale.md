---
'@weasel-js/svg': patch
---

An imported SVG text with `font-size="0"` takes its scale from the first tspan that is drawn, not from a hidden or empty one.

<!-- entry: fix visual -->
