## Merge separates equal fills whose properties were assigned in a different order
- where: packages/editing/src/booleans/booleans.ts:176 (planBooleanOp)
- scenario: Two overlapping shapes use solid paints `{ color: '#f00', opacity: 0.8 }` and `{ opacity: 0.8, color: '#f00' }`. The resolved fills retain property order, so their keys differ and Merge returns separate paths where it should unite the visible pieces of this one fill.
- evidence: read
- severity: medium
- size: function
- cause: order-sensitive serialization used for paint equality
- confidence: sure

## Short pencil strokes are closed on commit
- where: packages/editing/src/deps/insert.ts:131 (kitData)
- scenario: A quick pencil gesture produces three samples with a bend. The preview draws an open line through them, then the committed polygon adds a line from the last sample to the first. That extra edge appears even with stroke alone.
- evidence: read
- severity: medium
- size: line
- cause: closed polygon builder used for short freehand trails
- confidence: sure

## A provider rerender can discard the paint saved by the none toggle
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:34 (ActivePaintsProvider)
- scenario: A provider receives a shared values store and an inline defaults object. The user picks blue, toggles it to none and then the parent rerenders with equivalent defaults. The provider creates a new ActivePaints over the same store, which still contains none. The second toggle restores the default instead of blue because the saved paint belonged to the discarded instance.
- evidence: read
- severity: medium
- size: design
- cause: transient edit state tied to defaults object identity
- confidence: sure

## A later none toggle can resurrect paint from before an explicit reset
- where: packages/editing/src/activePaints/activePaints.ts:144 (toggleNone)
- scenario: Set a red fill, toggle it off, reset the fill to blue, then explicitly set the fill to none with setFill(null). Toggling on restores the old red, although this occurrence of none was set directly and has no paint saved by its toggle. The documented fallback for that case is the default.
- evidence: read
- severity: medium
- size: function
- cause: saved toggle paint survives unrelated slot writes
- confidence: sure

## Stroked Boolean modes can drop visible marker-only operands
- where: packages/editing/src/booleans/operands.ts:52 (inkOf)
- scenario: Intersect a filled rectangle with the visible tip of a fill-less line that has a fixed-paint arrowhead but no line paint. With strokes set to include, the code passes the open centerline through instead of using its rendered head, so the intersection cannot capture the arrowhead. resolveStroke expressly recognizes strokes that draw only marker heads.
- evidence: read
- severity: medium
- size: function
- cause: line paint required before checking marker ink
- confidence: sure

## Custom Boolean commit records the selection from operand capture for undo
- where: packages/editing/src/booleans/custom.ts:67 (commitBooleanPieces)
- scenario: A custom tool captures A and B as operands, the user selects C while its preview is open, and the tool commits a piece of A and B. Undo restores A and B as the selection instead of C, which was selected immediately before the commit. The geometry inputs can come from the earlier capture while the selection op needs its actual prior state.
- evidence: read
- severity: medium
- size: line
- cause: cached operand selection used as history baseline
- confidence: sure

## SVG clipboard extraction repeatedly scans the remaining payload
- where: packages/editing/src/clipboard/wireFormat.ts:80 (extractWeaselClipboardFromSvg)
- scenario: Copy a text node whose content includes many CDATA terminators, such as an XML listing. The writer emits a separate CDATA section for each terminator. On paste the extractor searches to the final metadata close from every section, giving quadratic work in the number of sections and blocking the UI for large text nodes.
- evidence: read
- severity: low
- size: function
- cause: repeated forward search for closing metadata across CDATA
- confidence: sure

## A rejected paste can discard the world-space form needed for retry
- where: packages/editing/src/clipboard/clipboardOps.ts:72 (useClipboardOps)
- scenario: A React-state adapter pastes into a translated container, so the clipboard temporarily holds the created nodes in local coordinates. After the insert flushes, the next attempt finds a world-space snapshot, but the adapter declines to create anything at that destination. The hook clears unread before the decline and useClipboard still holds the local nodes. A later successful paste uses those local coordinates as source coordinates, shifting the pasted cluster.
- evidence: read
- severity: medium
- size: function
- cause: deferred snapshot discarded before paste success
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

<!-- done: 8 findings, files read: 26 -->
