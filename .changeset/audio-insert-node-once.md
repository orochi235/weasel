---
"@weasel-js/audio": major
---

An insert chain refuses an effect whose input or output node a slot in any chain still holds.

One node can no longer sit in two slots under two wrappers. The node is free again once its slot has left the graph, after the removal's fade. Code that wrapped one node twice now throws at the second `add`; build a node per slot:

```ts
// Before: one shaper in two slots
chain.add({ input: shaper, output: shaper });
chain.add({ input: shaper, output: shaper }); // now throws
// After
const second = makeShaper(ctx);
chain.add({ input: second, output: second });
```

<!-- entry: breaking fix -->
