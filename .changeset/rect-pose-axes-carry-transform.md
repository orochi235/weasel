---
'@weasel-js/core': patch
---

An animated rect pose eases its skew or flip `transform` from start to end, rather than jumping to the end's on the first frame.

The descriptor's `axes` now has nine: `x`, `y`, `width`, `height`, `rotation`, and the four `transform` entries (identity when a pose has none).

<!-- entry: fix visual -->
