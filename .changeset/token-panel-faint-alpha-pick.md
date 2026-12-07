---
'@weasel-js/ui': patch
---

Picking a new color over a `TokenPanel` color with a faint alpha, such as `rgba(255, 0, 0, 0.001)`, keeps that alpha rather than writing a fully transparent color.

<!-- entry: fix -->
