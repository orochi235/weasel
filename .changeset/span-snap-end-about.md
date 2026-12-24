---
'@weasel-js/core': minor
---

`createSpanSnap`'s `end` takes a third argument, `about`: a point the end turns about for that call alone.

The start keeps its place, its hold, and its landing, and each of the two sessions stays open from call to call.

```ts
const proposed = span.end(p, mods);
const drawn = span.end(p, mods, movedStart);
```

<!-- entry: api -->
