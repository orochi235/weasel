---
"@weasel-js/kernel3d": minor
---

`createPickNearest` and `createNodeAtPoint3dDep` take a `blocks` option naming nodes that stop a pick's ray without being picked, such as an opaque floor.

```ts
const pickEvery = createPickNearest(world, { blocks: (node) => node.data.role === 'floor' });
```

A pick answers only what the ray enters no further along than the nearest blocker it enters, a tie going to the hit. A blocker the view does not show stops nothing. The options type is exported as `Pick3dOptions`; without `blocks`, picks are unchanged.

<!-- entry: new api -->
