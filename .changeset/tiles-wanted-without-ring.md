---
'@weasel-js/tiles': minor
'@weasel-js/core': minor
---

`TileScheme.wanted` takes an optional third argument, `ring`, which is `false` where the caller wants only the tiles on screen.

It defaults to listing the ring. A scheme that ignores it still works, and one that wraps another's `wanted` should pass it through:

```ts
const scheme = { ...plane, wanted: (view, level, ring) => plane.wanted(view, level, ring) };
```

`TileStream` passes `false` for the view a fling will land on, and `TilePyramid` for the level above the screen.

<!-- entry: api perf -->
