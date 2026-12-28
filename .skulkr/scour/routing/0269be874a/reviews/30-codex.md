## Revealing a suspended selection publisher discards a newer manual selection
- where: packages/routing/src/ambient/SelectionContext.tsx:140 (usePublishSelection)
- scenario: Keep the selection provider mounted while a canvas publisher suspends. Publish a selection by hand from a sibling, then reveal the same canvas with unchanged ids and kinds. useClaim retains the canvas's old claim across the hide and does not raise it on reveal, but React reruns the dropByHand layout effect and exposes the older canvas selection. The manual selection should last until a canvas actually publishes again.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: layout effect replay treated as a publish
- confidence: sure

## Explicitly absent selector keys turn a mode list into an ambiguous diagnostic
- where: packages/routing/src/eligibility/rule.ts:197 (describeValue)
- scenario: Describe the legal rule `{ mode: { in: ['normal', 'draw'], not: undefined } }`. Evaluation treats the undefined exclusion as absent and matches either mode, but the diagnostic prints `mode:in=normal+draw,not=undefined` instead of `mode:in(normal|draw)`. The plus sign is the formatter's conjunction marker.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: nested formatting counts absent keys
- confidence: sure

## Pointer subscriptions lose the receiver of a supplied store
- where: packages/routing/src/ambient/PointerContext.tsx:99 (usePointerPosition)
- scenario: Supply a PointerContextValue adapter through PointerContextProvider whose `get()` reads `this.getDropPoint()` and whose other methods delegate to a backing store. Consumers calling `store.get()` work, but mounting usePointerPosition passes the unbound method to React. Its snapshot read throws because the receiver is undefined. The provider's store contract accepts ordinary methods and the hook should invoke them on their store.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unbound external store methods
- confidence: sure

## Symmetric scrollbar gutters shift the content coordinate origin
- where: packages/routing/src/viewport/clientToCanvas.ts:64 (gutterOf)
- scenario: Measure a scroller with `scrollbar-gutter: stable both-edges` and two 15 px gutters on its horizontal axis. The offset-to-client size difference includes both 15 px gutters, yet gutterOf allocates all 30 px to one edge. The content box starts 15 px away from the actual origin, so a client point at its origin maps to a nonzero canvas coordinate. Both gutters should be subtracted from their own edges.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: assumes a gutter exists on only one edge
- confidence: sure

## Inline element measurements go stale after content changes
- where: packages/routing/src/viewport/useElementSize.ts:52 (elementSizeStore)
- scenario: Attach useElementSize to a non-replaced inline span with a short label, then update that label from a child component while retaining the same span. The first measurement reports the span's nonzero bounding size through contentBoxOf, but ResizeObserver never reports layout changes on an ordinary inline span. Ref tracking sees the same target and sync does not measure again. The hook's initial and subsequent readings should agree on which box is being measured.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: initial measurement and resize observation use different box semantics
- confidence: sure

## Removing stacked actions can leave a registration mounted in the test helper
- where: packages/routing/src/testing/registerAction.tsx:14 (RegisterActions)
- scenario: Render actions `[other, base, override]` where base and override have the same id, as the action registry explicitly supports, then render `[override]`. The first child no longer matches, so React indexes the remaining old children by key. The duplicate key overwrites base in that index, leaving React without a child to delete for base. Its registration can survive the update and reappear when override unmounts. Each registration needs a distinct reconciliation identity so removed actions release their entries.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: action id used as a unique React key for stacked registrations
- confidence: likely

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/rule.typetest.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 6 findings, files read: 19 -->
