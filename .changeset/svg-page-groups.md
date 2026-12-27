---
"@weasel-js/svg": minor
---

A dropped SVG shows only what its pages show: each page arrives as a group clipped to it.

`svgNodesToKitDrafts` takes `pageGroups: true` for the same, for a scene without the file's pages:

```ts
const drafts = svgNodesToKitDrafts(parsed, () => scene.mintId(), { pageGroups: true });
addSvgDrafts(scene, drafts, { layer: 'main' });
```

<!-- entry: fix api visual -->
