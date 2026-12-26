---
'@weasel-js/core': minor
'@weasel-js/editing': major
'@weasel-js/diagram': patch
---

A drawn insert's dep decides whether its shape is worth a node, so a 3D host commits a level drag across the ground

The insert and place actions hand every release to the `insert` dep, a zero-height screen box included. The kit's dep declines a gesture that drew nothing by the rule the preview paints by, now exported as `isInsertPreviewDrawn`, so a pencil with one sample makes no node. A custom `insert` dep must decline degenerate boxes itself.

```ts
commit(bounds, extras, ends) {
  if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
  // …
}
```

<!-- entry: breaking fix api -->
