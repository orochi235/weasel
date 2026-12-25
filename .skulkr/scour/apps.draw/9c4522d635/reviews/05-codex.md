## The Prefs reorder test passes when the moved row disappears
- where: apps/draw/tests-e2e/asset-editor.spec.ts:142 (dragging a row above another reorders the group test)
- scenario: If the drag drops Snap to grid from the tree while Show grid remains, the assertion accepts -1 as an earlier position and the next step never checks Snap to grid. The Alt+Up assertion uses the same comparison for Spacing hints.
- evidence: read
- severity: low
- size: line
- cause: missing indices accepted in order assertion
- confidence: sure

## The delete-and-undo test can capture the canvas before import completes
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:82 (multi-delete + undo preserves paint order test)
- scenario: When SVG import takes longer than two frames plus 300 ms, the before image can represent the previous scene or a blank canvas, so a correct delete and undo can fail the pixel comparison.
- evidence: read
- severity: low
- size: function
- cause: fixed delay in place of import completion
- confidence: likely

## The z-order test is documented as manual-only but runs in CI
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)
- scenario: A maintainer relying on the header expects this test to run only when invoked manually. The CI workflow invokes test:e2e:draw and the Playwright config includes every spec in the directory.
- evidence: read
- severity: low
- size: line
- cause: stale execution documentation
- confidence: sure

## Nudge action schemas are keyed by export name instead of runtime ID
- where: apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)
- scenario: The four calls to makeNudgeAction pass literal directions, but extraction reads the unsubstituted template from its body. It stores nudgeUpAction instead of nudge.up and drops the direction-specific label. A schema lookup by the registered action ID misses all four.
- evidence: read
- severity: medium
- size: design
- cause: factory parameters are discarded during literal extraction
- confidence: sure

## Valid shape schemas omit the inserted minimum size
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:36 (extractShapes)
- scenario: The built-in insert path adds minSize after kitData returns whenever the tool supplies minimum-size extras. The inspector derives its schema exclusively from the case literal, so inspecting a sized shape omits a field present on its inserted data.
- evidence: read
- severity: low
- size: function
- cause: extraction stops before shared insert processing
- confidence: sure

## Shape schemas label required input expressions as defaults
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:67 (propertiesOfLiteral)
- scenario: For a pen path the inspector lists e.path as a default even though that expression reads the path supplied by the caller. A rectangle similarly lists a constructor call using the current bounds as a default.
- evidence: read
- severity: low
- size: function
- cause: source length substitutes for checking whether an initializer is a default
- confidence: sure

## Removing a schema entry module disables the entire inspector index
- where: apps/draw/vite-plugin-trait-schemas/extract.ts:43 (extractTraitSchemas)
- scenario: In a development refactor that removes or renames an entry such as packages/gestures/src/ui/spec.ts, Vite invalidates the cached index on unlink. The next load throws while adding that file before any per-surface error handler runs, so the unrelated shape, op, and export panels also lose their data.
- evidence: read
- severity: medium
- size: function
- cause: entry loading bypasses extractor error isolation
- confidence: sure

## The source index uses one declaration for unrelated exports named View
- where: apps/draw/vite-plugin-source-index/exportInfo.ts:46 (indexExports)
- scenario: Both forge's sidebar and geom export View. Ordering paths selects forge's sidebar string union for the name View, so the index cannot return the geometry View interface or its docs for a lookup of that export.
- evidence: read
- severity: low
- fix: apps/draw/vite-plugin-source-index/exportInfo.ts, apps/draw/src/dev/sourceLookup.ts, apps/draw/src/dev/sourceIndex.types.ts
- size: design
- cause: symbol names are indexed without package identity
- confidence: sure

## Files read

apps/draw/icons/actions.mjs
apps/draw/icons/index.mjs
apps/draw/tests-e2e/asset-editor.spec.ts
apps/draw/tests-e2e/delete-undo-zorder.spec.ts
apps/draw/tests-e2e/playwright.config.ts
apps/draw/vite-plugin-callback-source.ts
apps/draw/vite-plugin-source-index.ts
apps/draw/vite-plugin-source-index/exportInfo.ts
apps/draw/vite-plugin-trait-schemas.ts
apps/draw/vite-plugin-trait-schemas/extract-actions.ts
apps/draw/vite-plugin-trait-schemas/extract-gestures.ts
apps/draw/vite-plugin-trait-schemas/extract-node.ts
apps/draw/vite-plugin-trait-schemas/extract-ops.ts
apps/draw/vite-plugin-trait-schemas/extract-shapes.ts
apps/draw/vite-plugin-trait-schemas/extract.ts
apps/draw/vite.config.ts

<!-- done: 8 findings, files read: 16 -->
