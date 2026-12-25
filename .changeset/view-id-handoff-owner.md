---
"@weasel-js/core": patch
---

When a `<CanvasView>` holding an id unmounts in the same commit that another mounts with it, the view that was waiting for the id keeps it; a waiting view that rebuilds keeps its place in line.

<!-- entry: fix -->
