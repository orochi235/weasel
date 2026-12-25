## The delete-and-undo test describes itself as manual-only even though CI runs it
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)
- scenario: A contributor relies on the header when changing the spec → the regression can fail CI because .github/workflows/ci.yml runs test:e2e:draw and its config includes this spec.
- evidence: read
- severity: low
- size: line
- cause: stale CI documentation
- confidence: sure

## Parallel Draw Playwright runs share the same Vite optimizer cache
- where: apps/draw/vite.config.ts:30 (Draw Vite config)
- scenario: Run the local Draw suite twice from one checkout or run it beside an active Draw dev server → separate ports and WAKE_EXTRA keep both processes alive, but both still write node_modules/.vite-draw. An optimizer rebuild can replace the files another server's browser is requesting, producing the outdated-dependency failures the cache override is intended to avoid.
- evidence: read
- severity: medium
- fix: apps/draw/tests-e2e/playwright.config.ts
- size: line
- cause: shared cache across server instances
- confidence: likely

## Factory-built actions are indexed under export names instead of their runtime IDs
- where: apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)
- scenario: Extract editing's nudgeUpAction → the factory returns id `nudge.${dir}` and label `Nudge ${NUDGE_LABEL[dir]}`. The extractor never binds the actual argument 'up', so the ID becomes nudgeUpAction and the label is absent. The directional Align, Distribute and Pathfinder factories likewise index under export names when their indexed ID expressions are unresolved.
- evidence: read
- severity: medium
- size: design
- cause: factory arguments lost during extraction
- confidence: sure

## The path schema loses the painted fill type when it reads the open-path override
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:72 (propertiesOfLiteral)
- scenario: Inspect the path shape schema for pen paths → insert.ts can carry the painted fill on closed paths and sets fill to null on open paths. The optional fill property from the conditional spread replaces the earlier painted descriptor wholesale, so the displayed type loses Fill. The schema should describe both outcomes.
- evidence: read
- severity: low
- size: function
- cause: conditional spread overwrites prior property descriptor
- confidence: likely

## The narrow-preview regression test accepts a side-by-side layout
- where: apps/draw/tests-e2e/asset-editor.spec.ts:126 (in a narrower window the panes give way rather than run off the edge)
- scenario: Grid density and Accent every remain side by side with a gap in the 1100px preview → the second disjunct is true and the test passes even though the rows did not stack as the test requires.
- evidence: read
- severity: low
- size: line
- cause: horizontal separation accepted as vertical stacking
- confidence: sure

## Source index invalidation leaves existing inspector tabs with stale source links
- where: apps/draw/vite-plugin-source-index.ts:57 (sourceIndexPlugin)
- scenario: Open an inspector tab and edit or add a TypeScript source that Vite has not loaded into the browser graph, such as an unused package export taking precedence in the index → the watcher clears the server cache but sends no update for the virtual index, so the tab keeps its old index until a reload.
- evidence: read
- severity: low
- size: function
- cause: cache invalidation without client update
- confidence: sure

## The createArrangeOp schema omits the callable parameter used for computed arrangements
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:49 (paramsOf)
- scenario: Inspect createArrangeOp while tracing the scene arrival path → it lists only fields of ArrangeArgs and hides the optional compute callback that arrivalWindow.ts passes as the second argument to decide where nodes land on first apply.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/traitSchemas.types.ts, apps/draw/src/dev/detail/OpDetail.tsx
- size: design
- cause: factory schema models only the first argument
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

<!-- done: 7 findings, files read: 16 -->
