---
'@weasel-js/labkit': major
---

`AnnotationInit` takes only the style fields its kind draws with: `width` on a stroke, line, arrow, rectangle or ellipse, `fontSize` on text, `color` on any kind, and the store drops any other from `add` and `update`.

`AnnotationInit` is now a union on `kind`, so the compiler refuses a point with a `width` or a rectangle with a `fontSize`. A caller building an init with a `kind` typed as `AnnotationKind` alongside a `width` or `fontSize` narrows the kind first:

```ts
// Before: accepted, and the width kept on a text mark that never draws it.
store.add({ target, kind, frac, width });
// After:
store.add(kind === 'text' ? { target, kind, frac, fontSize } : { target, kind, frac, width });
```

Marks already saved with such a field load as they were.

<!-- entry: breaking api fix -->
