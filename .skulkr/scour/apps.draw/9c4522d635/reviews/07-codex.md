## Reorder tests pass when the moved row disappears
- where: apps/draw/tests-e2e/asset-editor.spec.ts:142 (row reorder test)
- scenario: A drag regression removes Snap to grid while leaving Show grid present → the missing row's index of -1 compares less than the anchor's index, so the assertion passes. The keyboard check has the same failure mode for Spacing hints.
- evidence: read
- severity: low
- size: line
- cause: missing index accepted as a valid position
- confidence: sure

## The paint-order test accepts a partial deletion
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:115 (multi-delete + undo test)
- scenario: Select All regresses to selecting just the top rectangle → deleting it changes the screenshot and undoing it restores the original screenshot, so both assertions pass without exercising batch deletion.
- evidence: read
- severity: low
- size: function
- cause: deletion asserted as any pixel change
- confidence: sure

## Shape schemas omit the required-null fill of open pen paths
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:70 (propertiesOfLiteral)
- scenario: Finish an open pen path → insert.ts adds a final conditional spread containing fill: null. The spread's union contributes an optional fill descriptor, replacing the earlier paint descriptor, and the schema loses the condition that open paths always have fill: null.
- evidence: read
- severity: low
- size: function
- cause: conditional spread treated as unconditional descriptor replacement
- confidence: sure

## Op schema drops the callback that determines the arrangement
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:48 (paramsOf)
- scenario: Inspect createArrangeOp, which accepts an optional compute callback and uses it to determine poses on first apply when placed is absent → the schema only shows fields of ArrangeArgs and omits the callback.
- evidence: read
- severity: low
- size: design
- cause: extraction limited to the first parameter's fields
- confidence: sure

## Nudge action schemas are keyed by export names instead of action IDs
- where: apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)
- scenario: Extract nudgeUpAction from editing's barrel → makeNudgeAction('up') produces runtime ID nudge.up, but reading the factory body's interpolated string without its call-site argument falls back to nudgeUpAction. The same mismatch applies to the other directions.
- evidence: read
- severity: low
- size: design
- cause: factory arguments discarded during literal extraction
- confidence: sure

## The narrow viewport test accepts rows that stay side by side
- where: apps/draw/tests-e2e/asset-editor.spec.ts:126 (narrower window test)
- scenario: The preview keeps Grid density and Accent every horizontally adjacent at 1100 px → the x-coordinate branch passes even when they occupy the same vertical band, so the assertion does not verify the intended stacking.
- evidence: read
- severity: low
- size: line
- cause: horizontal separation accepted in stacking assertion
- confidence: sure

## The paint-order test is incorrectly documented as manual-only
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)
- scenario: A maintainer relies on the header to determine where the test runs → the CI workflow invokes test:e2e:draw, whose config collects this spec automatically.
- evidence: read
- severity: low
- size: line
- cause: stale test invocation documentation
- confidence: sure

## Pencil shape schema shows the fitter for every stroke length
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:45 (returnedLiteral)
- scenario: Insert a two-sample pencil stroke → the kit uses polylineFromPoints, but the inspector reports schneiderFit(samples, 2.0) as the path initializer for pencil because the extractor keeps the first conditional return. The short-stroke rectangle fallback is lost too.
- evidence: read
- severity: low
- size: design
- cause: first return selected without its branch condition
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
