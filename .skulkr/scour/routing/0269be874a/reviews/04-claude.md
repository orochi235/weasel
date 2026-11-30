# routing — blind review findings

## Two `useContributions` callers mounting together under one active-tool scope end on the last one's tool, not the first's
- where: packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount sync)
- scenario: two siblings call `useTools` / `useContributions` under one `ActiveToolContext` node, both with a non-null `focused` (`'select'` and `'pen'`), and mount in the same commit. Each captures `sync: ctx.active === null && opts.focused !== null` during its own first render, when the slot is still null for both, so both flags are true. Their mount effects then run in tree order: the first calls `ctx.setActive('select')`, the second calls `ctx.setActive('pen')`, and the slot ends on `'pen'`. The option's doc promises "First-mount-wins against the shared `ActiveToolContext`", which would leave it on `'select'`. On that first render each sibling also reports its own `focused` while only one of them wins. The effect never re-checks `ctx.active` before writing.
- evidence: read (activeToolContext.tsx:87 `setActive` replaces unconditionally)
- severity: low
- fix: packages/routing/src/contributions/useContributions.ts
- size: line
- cause: unseeded check read at render, not at effect time
- confidence: likely

## A publisher unmounting in the same render that delivers another publisher's selection clears that selection
- where: packages/routing/src/ambient/SelectionContext.tsx:126 (usePublishSelection, unmount cleanup)
- scenario: publisher A has published X. Publisher B publishes Y from its effect, which schedules the provider's `setState(Y)`. If the render that commits Y also removes A, A never re-renders, so `ctxRef.current` still holds the context value from A's last render, whose `selection` is X. The cleanup compares that stale `slot.selection` with A's own serialization, finds them equal, sees no other holder of X, and calls `publishSelection([])`. The slot that held B's live Y ends up empty. The doc says the slot is cleared "unless another publisher has written it since". The cleanup should compare against the provider's current state (for example, a ref the provider keeps beside `lastSerializedRef`), not against a context value captured at A's last render.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: cleanup reads a render-time snapshot of the slot
- confidence: likely

## Files read
packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 2 findings, files read: 35 -->
