---
'@weasel-js/renderer': major
'@weasel-js/core': major
---

A mesh patch's `points` type accepts only twelve or sixteen points, the counts `evalPatch` and `patchBounds` can evaluate

`MeshPatch.points` is `MeshPatchPoints`, a readonly tuple of twelve (`CoonsPatchPoints`) or sixteen (`TensorPatchPoints`) points, where it was `readonly MeshPoint[]`. A list built or mapped at runtime goes through `patchPoints`, which throws a `RangeError` on any other count:

```ts
const moved: MeshPatch = { ...patch, points: patch.points.map(f) };              // before
const moved: MeshPatch = { ...patch, points: patchPoints(patch.points.map(f)) }; // after
```

`isValidPatch(value)` now takes any value and narrows it to a `MeshPatch`, so a patch read from a document can be checked before use, and `isTensorPatch` is true for exactly sixteen points rather than sixteen or more.

<!-- entry: breaking fix api -->
