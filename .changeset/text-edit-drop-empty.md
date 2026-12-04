---
'@weasel-js/text-tools': minor
---

`useSceneTextEdit` can remove a text node whose edit ends with nothing in it but whitespace.

Pass `dropEmpty: true` to drop any such node, or a test of the node to drop only some, such as those with no background that still paints. The removal joins the edit's undo run, so a node added for the edit with `textEditJoin` leaves with it in one undo entry. Default `false`.

```ts
useSceneTextEdit(scene, host, { dropEmpty: (node) => !node.data.background });
```

<!-- entry: rank=5 new api -->
