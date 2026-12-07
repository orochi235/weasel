---
'@weasel-js/svg': patch
---

A looping SMIL path morph whose shapes have other commands than the path's own `d` no longer keeps every frame's path string for as long as its node lives.

<!-- entry: fix perf -->
