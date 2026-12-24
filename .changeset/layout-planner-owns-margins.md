---
'@weasel-js/diagram': minor
---

A `LayoutPlanner` can set `ownsMargins: true` to receive the graph with each node's real box and lay margins out itself.

`plannerPlan`, and so a live run and `DiagramView.layout`, then hands it the graph as it is rather than each node with a `margin` swapped for its footprint. Unset, nothing changes.

```ts
const planner: LayoutPlanner = { plan: (graph) => myPlan(graph), ownsMargins: true };
```

<!-- entry: api -->
