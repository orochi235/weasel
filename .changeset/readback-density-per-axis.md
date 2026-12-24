---
'@weasel-js/core': major
'@weasel-js/hud': patch
---

A loupe or eyedropper reads the pixel under the point on a canvas whose buffer density differs between its axes.

`regionAround` takes the density along each axis in place of one number:

```ts
regionAround(target, pointer, 2, 40, 20);              // before
regionAround(target, pointer, { x: 2, y: 2 }, 40, 20); // after
```

`regionOnCanvas` calls `rw` with the horizontal density and `rh` with the vertical one.

<!-- entry: breaking fix -->
