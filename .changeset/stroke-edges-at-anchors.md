---
"@weasel-js/stroke": minor
---

`strokeEdgesAtAnchors` answers how far a stroke's outline sits from each of its path's anchors, with the join there counted.

Hand it the anchors in `vertexWidths` order, each with its unit normal toward the right edge, and null for any to pass over. An anchor the trim leaves undrawn answers null:

```ts
const [start, corner] = strokeEdgesAtAnchors(path, stroke, [null, { at, normal }]);
if (corner) drawAcross(at, normal, corner.left, corner.right);
```

<!-- entry: api -->
