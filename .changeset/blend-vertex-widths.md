---
"@weasel-js/paint": minor
---

`blendVertexWidths(a, b, t, fallback)` answers the `vertexWidths` entry part of the way between two.

Each side is blended on its own, and a side neither entry sets stays unset, so it follows the stroke's width:

```ts
blendVertexWidths(10, { left: 5, right: 9 }, 0.5, stroke.width); // { left: 5, right: 7 }
```

<!-- entry: api -->
