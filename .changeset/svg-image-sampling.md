---
"@weasel-js/svg": minor
---

An image drawn with `sampling: 'nearest'` keeps its hard pixels in an SVG export, and `parseSvg` reads them back.

`SvgImageNode` gains `sampling`, written as `image-rendering="pixelated"`. A kit image node has no such field, so
`svgNodesToKitDrafts` says so through its new `onWarn`:

```ts
svgNodesToKitDrafts(parsed, nextId, { onWarn: (message) => console.warn(message) });
```

<!-- entry: fix visual api -->
