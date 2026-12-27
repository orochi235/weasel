---
'@weasel-js/diagram': minor
---

`DiagramView`'s `pickEdges` takes a function from an edge's id to whether that edge can be picked.

An edge it refuses is never picked by a click or a range, so it shows no route, end, or label handles:

```tsx
<DiagramView specs={specs} pickEdges={(edge) => !edge.startsWith('~')} />
```

Keep the function's identity steady between renders.

<!-- entry: new api -->
