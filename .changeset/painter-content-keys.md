---
'@weasel-js/core': minor
'@weasel-js/text-tools': minor
---

A painter can name the data fields it draws its content from, and a path made from its outline leaves them behind.

`NodeShapeEntry.contentKeys` lists them, `contentKeysOf(scene, id)` reads them for a node, and `pieceData(data, content)` drops them along with the geometry-bound fields it already dropped. The text painter names its string, runs, style, and box (a note's paper, padding, edge, shadow, and `minSize`), so a path made from text keeps its label and paint and none of its text.

```ts
registerNodeShape({ id: 'app:badge', /* … */ outline: badgeOutline, contentKeys: ['caption', 'badgeStyle'] });
```

<!-- entry: rank=5 new api -->
