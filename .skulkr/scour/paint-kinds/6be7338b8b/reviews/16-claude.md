## The lazily loaded built-in `mesh-gradient` is missing from `listPaintKinds` / `listGradientKinds` until something loads it, so an editor's kind bar cannot offer Mesh
- where: packages/paint-kinds/src/paintKinds.ts:120 (seed / LAZY_BUILTINS), packages/paint-kinds/src/paintKinds.ts:207 (listPaintKinds), packages/paint-kinds/src/paintKinds.ts:216 (listGradientKinds)
- scenario: an app imports `@weasel-js/paint-kinds` and mounts `PaintInput` or `GradientEditor` (`@weasel-js/ui`) on a solid or linear paint, and imports neither `@weasel-js/paint-kinds/mesh` nor anything that does. `seed()` declares `mesh-gradient` only as a loader in the renderer's `LOADERS`. `KINDS` stays without it, and `listPaintKinds()`/`listGradientKinds()` derive only from `KINDS.entries()`. So `usePaintKinds()`/`useGradientKinds()` return no Mesh entry, and the kind bar and gradient-kind switch never show Mesh. The only ways to get it into the registry are a mesh paint that is already in the document (`getPaintKind('mesh-gradient')` starts the load) or an explicit `warmPaintKinds`. The module docstring says the opposite: "The built-in kinds are registered here at module load so an editor's kind bar can enumerate every kind through one list". Expected: every built-in, lazy ones included, can be enumerated (for example a list entry whose code loads on first selection, or a warm started when the list is first read). At minimum the docs should say that lazy kinds don't appear until they load.
- evidence: read (paintKinds.ts seed/derivedList; renderer/src/paintKinds.ts registerPaintDrawKindLoader only pushes into LOADERS; ui PaintInput.tsx:155 and GradientEditor.tsx:92 list kinds only through these hooks)
- severity: medium
- fix: packages/paint-kinds/src/paintKinds.ts, packages/paint-kinds/src/usePaintKinds.ts
- size: design
- cause: lazy built-ins are declared only as loaders, and loaders are not listable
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

<!-- done: 1 findings, files read: 13 -->
