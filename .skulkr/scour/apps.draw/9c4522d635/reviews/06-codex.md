## The narrow layout test passes when the preview rows stay side by side
- where: apps/draw/tests-e2e/asset-editor.spec.ts:126 (narrower window test)
- scenario: Grid density and Accent every render on the same line with a horizontal gap → the horizontal disjunct passes even though the test calls for vertically stacked rows at 1100px.
- evidence: read
- severity: low
- size: line
- cause: assertion accepts either axis of separation
- confidence: sure

## The reorder assertions can pass when the moved row disappears
- where: apps/draw/tests-e2e/asset-editor.spec.ts:142 (dragging a row above another test)
- scenario: Drag Snap to grid and a regression removes its tree row while Show grid remains → the source index is -1 and compares less than the target's index, so the drag check passes. The Spacing hints keyboard check has the same failure mode.
- evidence: read
- severity: low
- size: line
- cause: unchecked indexOf missing-row sentinel
- confidence: sure

## The z-order spec describes itself as manual-only even though CI runs it
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:5 (file header)
- scenario: A maintainer checks whether the regression runs automatically → the header says it is not wired into CI, but .github/workflows/ci.yml:209 runs test:e2e:draw and the draw config matches this spec.
- evidence: read
- severity: low
- size: line
- cause: stale test invocation documentation
- confidence: sure

## The z-order comparison ignores swaps between neighboring colors
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:142 (multi-delete + undo preserves paint order test)
- scenario: Undo restores all rectangles with the first two reversed → the second rectangle's visible area changes from RGB (220, 77, 60) to (220, 60, 60), a 17-point green difference that pixelmatch's 0.1 threshold ignores. The test passes with a changed stacking order.
- evidence: read
- severity: low
- size: line
- cause: pixel threshold exceeds adjacent fixture color differences
- confidence: sure

## Concurrent Draw servers still share optimizer files
- where: apps/draw/vite.config.ts:30 (Draw Vite config)
- scenario: Leave a Draw dev server open and run the Draw Playwright suite from the same checkout after a workspace package edit → the two server processes use the same .vite-draw cache even on different ports. A rebuild can replace the optimized chunks and metadata that the other process still serves or expects, producing outdated dependency responses while tests run.
- evidence: read
- severity: medium
- fix: apps/draw/tests-e2e/playwright.config.ts
- size: function
- cause: optimizer cache shared across server instances
- confidence: likely

## Documented callback-source opt-in misses bundled package callbacks
- where: apps/draw/vite.config.ts:41 (Draw Vite config)
- scenario: Run the documented WEASEL_CALLBACK_SOURCE=1 npm run dev:draw and inspect a kit action such as viewport.dragPan → the ordinary workspace prebundle compiles the package with its own optimizer plugins, outside the dev transform that attaches __source, so the inspector receives the callback without its source link.
- evidence: read
- severity: medium
- size: line
- cause: instrumentation enabled independently of workspace prebundling
- confidence: sure

## Factory-built nudge and distribute schemas are keyed by export names
- where: apps/draw/vite-plugin-trait-schemas/extract-actions.ts:57 (extractActions)
- scenario: Read the schema index for nudge.up or distribute.horizontal → makeNudgeAction('up') uses a template expression typed at the factory declaration and makeDistributeAction('x') uses an indexed value typed as a union there. The extractor never binds the call arguments, so it emits entries such as nudgeUpAction and distributeHorizontalAction with missing labels rather than entries under their runtime ids.
- evidence: read
- severity: low
- size: design
- cause: literal extraction loses factory argument values
- confidence: sure

## The Arrange op schema drops its deferred computation argument
- where: apps/draw/vite-plugin-trait-schemas/extract-ops.ts:49 (paramsOf)
- scenario: Look up createArrangeOp to see how to defer the layout decision until apply → the inspector shows only the properties of ArrangeArgs and omits the exported factory's second parameter, compute?: () => ArrangedPose[].
- evidence: read
- severity: low
- size: function
- cause: only first parameter inspected
- confidence: sure

## The z-order test can pass after deleting only one rectangle
- where: apps/draw/tests-e2e/delete-undo-zorder.spec.ts:117 (multi-delete + undo preserves paint order test)
- scenario: Select All regresses to selecting just the top rectangle → Delete changes the screenshot, undo restores it, and both assertions pass without exercising batch deletion.
- evidence: read
- severity: low
- size: function
- cause: cleared-state assertion checks for any pixel change
- confidence: sure

## An empty remote URL starts a local server but leaves Playwright without its base URL
- where: apps/draw/tests-e2e/playwright.config.ts:19 (Playwright config)
- scenario: Run the local suite with DRAW_E2E_URL='' to clear a saved remote target → the config picks a local port and starts Vite, but baseURL stays an empty string, so the specs' relative page.goto URLs cannot resolve.
- evidence: read
- severity: low
- size: line
- cause: mixed truthiness and nullish checks for remote URL
- confidence: sure

## The path schema loses the painted fill type from closed paths
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:73 (propertiesOfLiteral)
- scenario: Close a path with the Pen tool's default fill → the insert dep keeps the Fill from painted(), but the schema replaces that field with the type from the later conditional spread that writes null only for open paths. The inspector's fill row omits Fill.
- evidence: read
- severity: low
- size: function
- cause: optional spread treated as unconditional property replacement
- confidence: sure

## The path schema omits the representation field inserted by Spiro
- where: apps/draw/vite-plugin-trait-schemas/extract-shapes.ts:73 (propertiesOfLiteral)
- scenario: Commit a Spiro path → useSpiroTool supplies data: { representation }, and boxKindData spreads it onto the node. The schema only enumerates named properties of the spread's generic Record<string, unknown> and omits representation from the path data table.
- evidence: read
- severity: low
- size: design
- cause: open-ended spread inspected without caller data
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

<!-- done: 12 findings, files read: 16 -->
