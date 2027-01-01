---
"@weasel-js/core": major
"@weasel-js/history": minor
---

Undo and redo leave alone a node or layer that an untracked edit replaced under the same id.

An entry's edits belong to the node or layer they were recorded on. Undoing a pose, data, flag, layer, or parent change, or a layer's rename, move, or add, skips a different one that has since taken the id, in the scene that recorded it and after a save and reload. A node that left and came back through undo, redo, or another scene's undo still counts as itself.

**Breaking:** an untracked edit that rebuilds a node by removing it and adding it again loses the undo of the node's earlier edits. Change it in place instead, which `reconcileSpecs` does for a whole list of specs:

```ts
reconcileSpecs(scene, before, after); // untracked, and each node keeps its identity
```

New in history: `ReplayMemory.continues`, optional, by which an op's owner keeps two ops that share a coalesce key in entries of their own.

<!-- entry: breaking behavior api fix -->
