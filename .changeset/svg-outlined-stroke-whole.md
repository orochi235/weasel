---
'@weasel-js/svg': patch
---

An exported trimmed stroke draws the dot its trim reaches on a zero-length subpath.

`serializeSvg` writes an outlined stroke over several subpaths as one outline of the whole path.

Export of such a path no longer measures the whole path once for every subpath it holds.

<!-- entry: fix visual data perf -->
