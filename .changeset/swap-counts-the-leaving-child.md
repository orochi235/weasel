---
"@weasel-js/core": minor
"@weasel-js/diagram": minor
---

A full container can swap one of its children for a node outside it: `canDropInto` is told which child leaves in the same edit.

`CanDropIntoDep` takes an optional third argument, `leaving`, the ids leaving `parent` in the same edit. The swap command and the swap drop pass the node each side trades away, so a dep with a capacity can count it out; a plain drop passes none. `diagramCanDropInto` forwards it to `canReparent`, whose `CanReparent` type takes it too.

```ts
const canDropInto: CanDropIntoDep = (parent, ids, leaving = []) =>
  childrenOf(parent).filter((id) => !ids.includes(id) && !leaving.includes(id)).length + ids.length <= 4;
```

<!-- entry: api fix -->
