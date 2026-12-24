## Re-rendering the active-paints provider can reset focus and discard the paint saved by Toggle None
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:34 (ActivePaintsProvider)
- scenario: A host supplies a shared values store and an inline defaults object. Focus stroke, toggle it off, and trigger an unrelated host re-render. The equivalent defaults object causes the provider to create a fresh controller, resetting focus to the initial slot and losing the paint hidden by the toggle. An unrelated render should preserve both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controller lifetime follows object identity of initialization props
- confidence: sure

## Committing saved Boolean operands records the selection from preview time in undo
- where: packages/editing/src/booleans/custom.ts:66 (commitBooleanPieces)
- scenario: A custom tool resolves operands for a preview with A and B selected. The user selects C before confirming the preview of A and B. The commit still replaces A and B as requested, but undo restores A and B as the selection because the batch records the preview-time selection. Undo should restore C, which was selected immediately before the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: operand snapshot also supplies the commit-time selection baseline
- confidence: sure

## Short pencil trails commit as closed paths
- where: packages/editing/src/deps/insert.ts:131 (kitData)
- scenario: Draw a short pencil gesture sampled at three non-collinear points. The commit uses polygonFromPoints, drawing a third edge back to the start and turning the trail into a triangle. The pencil should draw just the two sampled segments. The same branch closes two-sample trails and replaces their end caps with joins.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closed polygon builder used for an open trail
- confidence: sure

## Merge splits identical fills when their object fields were inserted in different orders
- where: packages/editing/src/booleans/booleans.ts:173 (planBooleanOp)
- scenario: Merge two partly overlapping rectangles whose resolved solid paints are {color: '#336699', opacity: 0.5} and {opacity: 0.5, color: '#336699'}. The paints draw identically, but JSON.stringify produces different keys, so Merge trims the rectangles into separate results instead of uniting their visible pieces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: serialized property order used as paint equality
- confidence: sure

## Stroke-aware Booleans omit standalone arrowheads
- where: packages/editing/src/booleans/operands.ts:52 (inkOf)
- scenario: Unite an unfilled SVG line with stroke none and an independently filled end marker with a rectangle touching the arrowhead. The line draws its marker, but the Boolean code returns the bare line before outlining it. The rectangle is left without the arrowhead geometry even though the unfilled mode should count the marker ink.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absence of line paint treated as absence of all stroke ink
- confidence: sure

## Rapid cascaded pastes can treat a page-local pose as a world pose
- where: packages/editing/src/clipboard/clipboardOps.ts:71 (useClipboardOps)
- scenario: Copy a node at world x=0 and paste twice in one React event using a state-backed adapter with a destination page at world x=100 and a +1 world cascade. The first paste returns a local x=-99. With state still unflushed, the second paste treats -99 as world x, yielding local x=-198 instead of -98. The page-relative and lagging-adapter cases exercised in clipboardOps.test.tsx can occur together.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unflushed clipboard fallback uses created nodes in the wrong coordinate space
- confidence: sure

## A failed paste retry discards the pending conversion to a world-space snapshot
- where: packages/editing/src/clipboard/clipboardOps.ts:72 (useClipboardOps)
- scenario: A React-state adapter pastes into a translated page, leaving a pending snapshot. An immediate attempt into a destination that refuses the paste returns no nodes while React is still flushing. useClipboard retains the created items but useClipboardOps has cleared their pending snapshot. The next successful paste after React flushes reads those page-local items as a world snapshot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending snapshot cleared before paste succeeds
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
