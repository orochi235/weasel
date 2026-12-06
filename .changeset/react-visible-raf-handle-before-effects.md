---
'@weasel-js/react': patch
---

A `useVisibleRaf` frame always receives its loop, even when a child requests a frame on mount from a clock that runs it at once.

<!-- entry: fix -->
