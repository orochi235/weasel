---
'@weasel-js/measure': major
---

A measurement's handles and line take a press only within 6 screen pixels under unequal zoom, and `measureHitAt` takes its reach in pixels and the view's scale

`measureHitAt` compares on screen, per axis, as the handles are drawn, rather than against one world tolerance.

```ts
// before
measureHitAt(scene, ms, p, pxReach(6, view.scale), picked);
// after
measureHitAt(scene, ms, p, 6, view.scale, picked);
```

<!-- entry: breaking fix api -->
