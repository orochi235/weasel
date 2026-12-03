---
'@weasel-js/svg': minor
---

`svgClipBinder` binds `<id>.trim.start` and `<id>.trim.end` to the stroke of element `id` when given `trims`.

```ts
const binder = svgClipBinder(scene, parsed, drafts, { trims: animator.trimOverrides });
```

<!-- entry: api -->
