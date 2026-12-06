---
'@weasel-js/svg': patch
---

`parseSvg` loops a finitely repeated SMIL pass in a nested timeline, so a short cycle repeated for hours makes few keys.

An animation that accumulates is still laid out pass by pass, up to 10,000 keys; past that it is imported without accumulating, with a warning.

<!-- entry: fix perf data -->
