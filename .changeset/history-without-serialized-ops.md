---
'@weasel-js/history': minor
'@weasel-js/core': minor
---

`withoutSerializedOps(saved, drop)` leaves ops out of a finished history snapshot the way a live history's own snapshot leaves out `sessionOnly` ones.

Each entry loses the named ops from both halves with its runs kept in step, an entry left with none is dropped, and a branch that forked from a dropped entry forks from the state beneath it:

```ts
const kept = withoutSerializedOps(saved, (op) => op.name === 'guides');
```

<!-- entry: new api -->
