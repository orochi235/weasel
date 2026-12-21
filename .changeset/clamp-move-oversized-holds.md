---
'@weasel-js/editing': patch
---

`clampMove` holds a selection wider or taller than its bounds where it started along that axis, rather than jumping it to an edge when the drag begins

<!-- entry: fix -->
