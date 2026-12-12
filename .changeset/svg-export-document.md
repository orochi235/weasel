---
'@weasel-js/svg': minor
---

`exportDocumentSvg` writes a whole document as an SVG file weasel reopens as the scene it was, every page clipped to itself.

```ts
const svg = await exportDocumentSvg(scene, { title: 'Poster', background: '#ffffcc' });
// A selection, fitted to its ink, read when called so a Cut right after does not empty it:
const copied = await exportDocumentSvg(scene, { roots: selection.current });
```

`documentSvgNodes` is the node tree it writes, for a caller serializing on its own. `namespaces` and `documentMeta` add an app's own vocabulary beside the scene's.

<!-- entry: rank=20 api new data pick -->
