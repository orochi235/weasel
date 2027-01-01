---
"@weasel-js/core": minor
"@weasel-js/editing": patch
---

Align, distribute, and flip use the visible positions of objects across parallax layers. Literal reference points and rectangles use camera-world coordinates. Callers of `moveEachOps` can specify `space: 'camera'` on an entry to give its delta in camera-world coordinates.

<!-- entry: fix api visual -->
