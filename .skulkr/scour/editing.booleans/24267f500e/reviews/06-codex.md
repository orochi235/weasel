## Setting a new paint can leave an obsolete paint in the none toggle
- where: packages/editing/src/activePaints/activePaints.ts:144 (toggleNone)
- scenario: Set fill to red, toggle it off, choose blue, then explicitly set fill to none. The next toggle brings back red from the earlier toggle cycle. That red was never toggled off in the current cycle, so the toggle should use its default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent paint writes leave the toggle's restore state intact
- confidence: sure

## Mounting the provider writes to a shared store during React render
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:34 (ActivePaintsProvider)
- scenario: With an already mounted tool-options subscriber, open a subtree containing this provider with that same store and an initial fill. If the shared fill is unset, rendering the subtree writes and notifies subscribers before React commits. Even a render React abandons can leave the initial paint applied to the running canvas.
- evidence: read
- severity: medium
- fix: packages/editing/src/activePaints/activePaints.ts
- size: design
- cause: shared-store initialization inside useMemo
- confidence: sure

## Merge can keep equal gradient fills in separate pieces
- where: packages/editing/src/booleans/booleans.ts:176 (planBooleanOp)
- scenario: Merge overlapping shapes whose resolved fill paints contain equal gradient fields constructed in different property insertion orders. The serialized keys differ, so Merge trims them as different fills instead of uniting them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: property-order-sensitive fill equivalence
- confidence: likely

## Fast repeated pastes can feed local poses into a world-space snapshot
- where: packages/editing/src/clipboard/clipboardOps.ts:71 (useClipboardOps)
- scenario: Paste into a translated container with a React-state adapter, then call paste again before React flushes the first insert. The adapter still cannot snapshot the first result, so its locally positioned nodes are consumed as if they were a world-space copy. For a cascade paste, this can shift the second copy by the container origin in addition to the intended offset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallback substitutes created nodes for clipboard snapshot items
- confidence: sure

## Repeated paste can lose items that were temporarily omitted
- where: packages/editing/src/clipboard/clipboardOps.ts:84 (useClipboardOps)
- scenario: Paste a snapshot with both an ordinary node and an edge that the target adapter currently cannot restore. The successful paste replaces the clipboard with a snapshot of the ordinary node alone. Paste again after restoring the edge's missing endpoint and the edge is never retried, although there has been no new copy.
- evidence: read
- severity: medium
- fix: packages/editing/src/clipboard/materializePaste.ts
- size: design
- cause: cascade snapshot replaces the original payload even after partial materialization
- confidence: likely

## Declined inserts advance the canvas's palette
- where: packages/editing/src/deps/insert.ts:210 (make)
- scenario: A shape factory rejects a too-small drag by returning null. The next successful insert from an unstyled tool skips a palette color despite there having been no intervening insert.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sequence increment precedes the factory's acceptance
- confidence: sure

## Boolean adapters can omit the entire mutation path
- where: packages/editing/src/booleans/booleans.ts:92 (BooleansAdapter)
- scenario: A custom adapter implements the required reads, node factory and ordering methods but omits both applyOps and the optional direct mutation methods. Union reaches the generic op dispatcher with no way to delete the sources, insert results or change selection. The contract should require a batch applier or a complete direct mutation path.
- evidence: read
- severity: low
- fix:
- size: design
- cause: both ways of applying a Boolean result are optional
- confidence: sure

## Files read
packages/editing/src/actionGroups.ts
packages/editing/src/actionParamSchema.ts
packages/editing/src/activePaints/ActivePaintsProvider.tsx
packages/editing/src/activePaints/actions.ts
packages/editing/src/activePaints/activePaints.ts
packages/editing/src/activePaints/index.ts
packages/editing/src/activePaints/paintSelection.ts
packages/editing/src/booleans/booleans.ts
packages/editing/src/booleans/commit.ts
packages/editing/src/booleans/custom.ts
packages/editing/src/booleans/index.ts
packages/editing/src/booleans/operands.ts
packages/editing/src/booleans/pieces.ts
packages/editing/src/booleans/placement.ts
packages/editing/src/booleans/useBooleans.ts
packages/editing/src/booleans/useBooleansAdapter.ts
packages/editing/src/clipboard/clipboardOps.ts
packages/editing/src/clipboard/index.ts
packages/editing/src/clipboard/materializePaste.ts
packages/editing/src/clipboard/osClipboard.ts
packages/editing/src/clipboard/useClipboard.ts
packages/editing/src/clipboard/wireFormat.ts
packages/editing/src/deps/areaSelect.ts
packages/editing/src/deps/booleans.ts
packages/editing/src/deps/insert.ts
packages/editing/src/deps/lassoSelect.ts

<!-- done: 7 findings, files read: 26 -->
