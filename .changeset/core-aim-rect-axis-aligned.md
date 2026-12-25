---
'@weasel-js/core': major
---

A turned rect used as a view's aim is outlined by its marker as the same axis-aligned box the view's camera shows.

`AimRect`, a rect aim's `extent`, is now a plain rect plus `flip`, with no `rotation` or `transform`. `rectAim`, `viewForAim` and an aim-held `<CanvasView>`'s `aim` take the new `AimRectInput`, which still accepts a framed rect and boxes it with the new `toAimRect`. Code that typed a turned rect as `AimRect` types it as `AimRectInput`:

```ts
const aim: AimRectInput = { x: 0, y: 0, width: 100, height: 50, rotation: Math.PI / 2 };
rectAim('pip', aim).extent; // { x: 25, y: -25, width: 50, height: 100 }
```

<!-- entry: breaking fix api -->
