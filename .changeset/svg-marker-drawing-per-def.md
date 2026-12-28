---
'@weasel-js/svg': patch
---

Reopening an SVG whose strokes draw one unregistered marker differently keeps each stroke's own drawing.

`ParseResult.markers` lists the first drawing under the marker's key and each other one under the key with a hash of what it draws.

<!-- entry: fix visual -->
