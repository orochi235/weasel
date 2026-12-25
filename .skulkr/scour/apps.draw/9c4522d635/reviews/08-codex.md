## Paint-order regression test can pass after deleting only part of the stack
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:116 (multi-delete + undo preserves paint order)
- scenario: If Select All regresses to selecting just the top imported rectangle, deleting it still changes the screenshot. Undo can then restore that one rectangle and meet the final pixel comparison without ever exercising batch undo.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: delete assertion checks any change instead of an empty canvas
- confidence: sure

## Paint-order test advertises a manual-only invocation despite running in CI
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)
- scenario: A maintainer reading the spec is told this test is manual only. The CI workflow invokes test:e2e:draw and this file matches that suite's testMatch.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: stale test documentation
- confidence: sure

## Asset reorder assertions accept a missing moved row
- where: apps/draw/tests-e2e/asset-editor.spec.ts:142 (dragging a row above another reorders the group, and Alt+Up moves the selected row)
- scenario: If dropping Snap to grid removes the row while Show grid remains, indexOf returns -1 for the moved row and the assertion passes. The Alt+Up assertion likewise passes if Spacing hints disappears. Both assertions should require the two rows to remain in the tree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked missing index
- confidence: sure

## Asset opening scenarios never check the preview
- where: apps/draw/tests-e2e/asset-editor.spec.ts:109 (opening each asset draws its structure and preview)
- scenario: Opening Arrange with a broken or empty preview can pass as long as the tree has a row and its Name field appears. The scenario claims to cover the preview for each selected asset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing preview assertion
- confidence: sure

## Nudge action schemas are filed under export names instead of action IDs
- where: apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)
- scenario: The editing barrel exports nudgeUpAction from makeNudgeAction('up'). The checker sees the factory's interpolated id as nonliteral at its declaration, so the index has nudgeUpAction and no nudge.up entry. The other three directions have the same mismatch.
- evidence: read
- severity: low
- fix:
- size: design
- cause: factory argument context lost during extraction
- confidence: sure

## Arrange factory schema drops its compute argument
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:49 (paramsOf)
- scenario: Inspect the arrange op factory, which accepts an optional compute callback to decide where nodes land on first apply. The displayed parameter rows describe placed alone and omit the callback that enables deferred arrangement.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/detail/OpDetail.tsx
- size: design
- cause: signature extraction limited to first argument object's fields
- confidence: sure

## Shape schemas omit minimum size added by the default insert path
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:34 (extractShapes)
- scenario: The inspector describes a rect using only its case's returned literal. In insert.ts the default insert path adds minSize after kitData returns whenever minSizeOf(extras) yields a size. The field is absent from the extracted node data schema.
- evidence: read
- severity: low
- fix:
- size: function
- cause: extraction ends before shared data postprocessing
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
