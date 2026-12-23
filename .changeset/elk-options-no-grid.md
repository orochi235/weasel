---
'@weasel-js/diagram-elk': major
---

`elkPlan`, `elkLayout`, and `elkPlanner` no longer accept a `grid` option, which ELK never read.

Drop `grid` from the options you pass them; it changed nothing. A planner handed a run's options that hold a `grid` meant for another layout still ignores it.

```ts
await elkPlan(graph, { direction: 'right', grid: { columns: 3 } }); // now a type error
await elkPlan(graph, { direction: 'right' });
```

<!-- entry: breaking fix api -->
