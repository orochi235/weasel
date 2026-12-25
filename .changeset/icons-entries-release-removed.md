---
'@weasel-js/icons': patch
---

An icon registry no longer keeps removed glyphs reachable through its cached `entries()` until the next read.

<!-- entry: rank=-2 fix perf -->
