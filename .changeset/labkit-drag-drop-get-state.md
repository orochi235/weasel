---
'@weasel-js/labkit': major
---

`useDragDrop` takes a required `getState`, and checks each drop once against the state it is about to write

An item can be placed again after an undo, or into a state that starts `undefined`, and `canvas.itemAdded` is emitted only for an item that lands. `getState` answers the state with every write already made, including those not yet rendered. An instrument's own `dragDrop` needs no change; a direct call passes the store's current state:

```ts
useDragDrop({ capability, state, config, setState, emit }); // before
useDragDrop({ capability, state, getState: () => store.getState().state, config, setState, emit }); // after
```

<!-- entry: rank=5 fix breaking api -->
