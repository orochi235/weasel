---
"@weasel-js/editing": minor
---

`resizeCursorAlong(axis)` gives an affordance region the kit's resize cursor for a drag along a world direction.

It is the cursor the selection's resize handles show, turned with the view's scale:

```ts
const region = { cursor: resizeCursorAlong({ x: 0, y: 1 }), /* … */ };
```

<!-- entry: api -->
