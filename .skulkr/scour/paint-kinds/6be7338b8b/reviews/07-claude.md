## `listPaintKinds` hand-rolls the registry's `createValuesReader`
- where: packages/paint-kinds/src/paintKinds.ts:189 (derivedList / allKinds)
- scenario: `allKinds = derivedList((all) => all.map((e) => e.value))` reimplements `createValuesReader(KINDS.reflection)` from `packages/registry/src/reflectable.ts:289`, which does the same thing: keep the frozen values array until `entries()` changes. That is one decision with two definitions, so a change to how the registry snapshots (for example, revision-keyed rather than identity-keyed) has to be made twice. The gradient list could take a filter over the shared reader's output.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: duplicated snapshot helper
- confidence: sure

## A built-in gradient's `stopsOf` returns `undefined` for a paint with no `stops`, and `withPaintKind` passes that on
- where: packages/paint-kinds/src/paintKinds.ts:96 (gradientKind.stopsOf), :232 (withPaintKind)
- scenario: `colorOf` reads `(paint as Partial<GradientPaint>).stops` and allows them to be missing, but `stopsOf` casts and returns `paint.stops` unchecked. Take a gradient deserialized without `stops` and retarget it to a non-built-in gradient kind such as `mesh-gradient`, or to a built-in someone has overridden. `withPaintKind` calls `to.fromStops(undefined)`. `meshFromStops` or `gradientForBounds` then builds a paint whose `stops` is `undefined`, and the next `resolveGradientStops` throws on `[...undefined]`. The function promises `GradStop[]`, so it should return `stops ?? []`, as `colorOf` already assumes.
- evidence: read
- severity: low
- size: line
- cause: unguarded cast, unlike sibling slot
- confidence: likely

## Files read
packages/paint-kinds/src/icons.gen.ts
packages/paint-kinds/src/icons.table.ts
packages/paint-kinds/src/index.ts
packages/paint-kinds/src/mesh.ts
packages/paint-kinds/src/meshKind.ts
packages/paint-kinds/src/meshKindLazy.ts
packages/paint-kinds/src/paintKindEntry.ts
packages/paint-kinds/src/paintKinds.ts
packages/paint-kinds/src/react.ts
packages/paint-kinds/src/svgNative.ts
packages/paint-kinds/src/test-seams.ts
packages/paint-kinds/src/tileSvg.ts
packages/paint-kinds/src/usePaintKinds.ts

<!-- done: 2 findings, files read: 13 -->
