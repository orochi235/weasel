---
'@weasel-js/geom': major
---

A path snap index keeps the targets it was made with, and a `PathSnapTarget`'s fields are read-only

`createPathSnapIndex` copies its `extra` targets, so editing one afterwards no longer moves it, or loses it, in the index. An assignment to a target's field no longer compiles: build a new index for a target that moves.

```ts
target.x = 30; // before
index = createPathSnapIndex(paths, [{ ...target, x: 30 }]); // after
```

<!-- entry: breaking fix -->
