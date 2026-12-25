---
"@weasel-js/core": major
---

A resolved insert preview's `shape` is typed `string`, since a consumer's own insert kind arrives there with box geometry.

`ResolvedOverlay`'s `insertPreview.shape` was typed `KitInsertShape`, so an exhaustive switch over it compiled and then missed a custom kind. Give such a switch a default branch.

```ts
switch (ov.shape) {
  case 'ellipse': return drawEllipse(ov);
  // …
  default: return drawBox(ov); // a consumer's own kind
}
```

<!-- entry: fix breaking -->
