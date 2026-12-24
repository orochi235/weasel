---
"@weasel-js/editing": major
---

`useAlign` and `useDistribute` skip a node that has been deleted, and aligning to a deleted key node does nothing, instead of throwing.

`AlignAdapter` and `DistributeAdapter` now require `getNode(id)`, answering the node or `undefined` when it is not in the scene. Over a scene, pass its lookup:

```ts
useAlign({ getSelection, getNode: (id) => scene.get(id), getPose, getParent });
```

<!-- entry: rank=5 fix breaking api -->
