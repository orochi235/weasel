---
'@weasel-js/routing': patch
---

`useGestureDispatcher` moves its listeners to the new element when a host keeps one `canvasRef` and swaps the element it points to, as a changed `key` does.

<!-- entry: fix -->
