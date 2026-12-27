---
"@weasel-js/renderer": minor
"@weasel-js/core": minor
---

A canvas that draws on demand draws a pattern tile that could not rasterize at first as soon as it can, without waiting for another redraw.

Code driving a `WeaselRenderer` itself can listen for such a tile with the new `subscribeTileReady`, as it does for images with `subscribeImageReady`:

```ts
const stop = subscribeTileReady(() => requestRedraw());
```

<!-- entry: fix api -->
