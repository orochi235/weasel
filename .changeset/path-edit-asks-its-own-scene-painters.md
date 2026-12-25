---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

A plain rectangle stays path-editable in one canvas when another canvas's scene registers a painter that matches it

`classifyPathStorage`, `hasEditablePath`, `resolveEditablePathOf`, `pathEditPathOf`, `storeEditablePath`,
`liveEditablePath`, `liveDrawnPath` and `liveAnchorMarkers` take the scene's painter registry as a
last, optional argument, and the `editAnchors` dep carries it as `shapes`. With one, a bare rect pose is
editable when that scene draws it as its rect. Without one, the old cautious check applies: no
scene's painter may claim it. The canvas, its commits, the path commands and path-tools' previews
pass their scene's registry, so reading and storing agree.

```ts
hasEditablePath(node, nodeShapesOf(scene));
```

<!-- entry: fix, api -->
