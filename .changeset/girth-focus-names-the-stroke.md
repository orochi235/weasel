---
"@weasel-js/path-tools": major
---

`GirthFocus` names the stroke the Girth tool last touched, and the overlay measures its marks from the scene as it draws.

It holds `scene`, `id`, the `hover` point, and an in-flight `drag`, in place of `anchors`, `normals`, `widths`, `fallback`, `drawn`, and `grab`. `GirthEnv.noteScene` is gone, since nothing has to be told when the scene changes. Code that sets a focus of its own for `createGirthOverlay` writes:

```ts
// before
setFocus({ id, anchors, normals, widths, fallback, grab: { edge, at } });
// after
setFocus({ scene, id, hover: { at: pointer, reachPx: 6 } });
```

<!-- entry: breaking api -->
