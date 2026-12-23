---
'@weasel-js/gestures': minor
'@weasel-js/ui': patch
'@weasel-js/core': patch
'@weasel-js/labkit': patch
---

A drag ghost or a lite loupe lands at the pointer inside a rotated or skewed portal host.

`FixedSeat` gains `axes`, the host's full 2×2 transform, and `toLocal(x, y)`, which turns a client point into the `left` and `top` a fixed box there needs. Place points with `toLocal` rather than dividing by `scale`, which is now each axis's length and is meant for widths and heights:

```ts
const at = seat.toLocal(clientX, clientY);
ghost.style.left = `${at.x}px`;
ghost.style.top = `${at.y}px`;
```

<!-- entry: fix api -->
