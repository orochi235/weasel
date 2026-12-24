---
"@weasel-js/stroke": minor
---

`nearestStrokeEdge` answers which anchors of the path its hit lies between, as `segment`.

`from` and `to` are numbered as `vertexWidths` numbers them, and `t` is the fraction of the drawn length between them:

```ts
const { from, to, t } = nearestStrokeEdge(path, stroke, x, y)!.segment;
```

A hit always has the field, so code that builds a `StrokeEdgeHit` of its own adds it.

<!-- entry: api -->
