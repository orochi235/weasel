---
'@weasel-js/svg': patch
---

`serializeSvg` writes a trimmed or variable-width stroke over several subpaths as one outline of the whole path, so a dot the trim reaches on a zero-length subpath is drawn.

Export of such a path no longer measures the whole path once for every subpath it holds.

<!-- entry: fix visual data perf -->
