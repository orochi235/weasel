---
'@weasel-js/editing': patch
---

A stroked shape dragged through its opposite edge keeps that stroke edge where it was, and keeps the aspect Shift holds.

The far edge of the stroke, not of the path inside it, is what stays put, so the flipped shape sits one stroke width farther along than it did. A drag that leaves less room than the stroke makes the shape flat.

<!-- entry: fix visual -->
