---
'@weasel-js/svg': patch
---

`parseSvg` imports a SMIL animation repeated a finite number of times as one pass looped by a nested timeline, so a short cycle repeated for hours no longer makes a key for every pass.

An animation that accumulates is still laid out pass by pass, up to 10,000 keys; past that it is imported without accumulating, with a warning.

<!-- entry: fix perf data -->
