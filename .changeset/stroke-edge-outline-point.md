---
"@weasel-js/stroke": minor
---

`nearestStrokeEdge` answers the point of the outline it measured to, as `outline`.

It lies along the path's normal beside the path and on the cap past an open end, so an editor can mark it or measure to it:

```ts
const hit = nearestStrokeEdge(path, stroke, x, y);
if (hit) drawDot(hit.outline.x, hit.outline.y);
```

A hit always has the field, so code that builds a `StrokeEdgeHit` of its own adds it. Past a round cap whose two edges differ, `gap` is measured to the cap as drawn.

<!-- entry: api fix -->
