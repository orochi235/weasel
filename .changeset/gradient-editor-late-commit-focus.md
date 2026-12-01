---
'@weasel-js/ui': patch
---

`GradientEditor` selects and focuses an added stop, and moves the selection off a removed one, when the caller applies `onChange` after a delay rather than in the same render.

<!-- entry: fix -->
