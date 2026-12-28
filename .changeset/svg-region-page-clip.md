---
"@weasel-js/svg": minor
---

An SVG region export cuts what is on a page to the page's edges, as the canvas does.

`svgNodesFromKit` does the same for `roots` that sit under a clipping node, given the new option:

```ts
svgNodesFromKit(tree, { roots, clipRoots: true });
```

<!-- entry: fix visual api -->
