---
'@weasel-js/svg': patch
---

A gradient exported under a frame and then edited to take its `gradientTransform` from a template reads back in place, and no other gradient takes its transform.

<!-- entry: fix data -->
