---
'@weasel-js/modes': major
---

`ModeMachine.holdsEdits()` says whether the open mode holds edits its discard or cancel would take back.

It is true once the mode's journal has an entry to undo, or once it records to the history in a session that has
recorded an edit since the mode opened. An object standing in for a `ModeMachine` has to answer it too:

```ts
const machine: ModeMachine = { ...other, holdsEdits: () => false };
```

<!-- entry: breaking api -->
