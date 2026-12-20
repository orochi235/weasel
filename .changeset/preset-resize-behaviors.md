---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

A preset can hold every resize on its canvas to a rule, through `resizeBehaviors`.

```ts
const boxes: FeaturePreset = { id: 'boxes', resizeBehaviors: [clampMinSize({ minWidth: 60, minHeight: 40 })] };
```

They run after `selectTool.resize`'s own behaviors, in preset order.

<!-- entry: rank=8 new api -->
