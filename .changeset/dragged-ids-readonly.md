---
"@weasel-js/core": major
"@weasel-js/editing": patch
---

`GestureContext.draggedIds` and `ResizeGestureContext.draggedIds` are `readonly string[]`

The list a behavior is handed is the selection's own or the action's, so sorting or editing it in place changed the selection. A behavior that reorders the ids copies them first:

```ts
const ids = [...ctx.draggedIds].sort();
```

A helper that takes `draggedIds` declares its parameter `readonly string[]`.

<!-- entry: breaking fix api -->
