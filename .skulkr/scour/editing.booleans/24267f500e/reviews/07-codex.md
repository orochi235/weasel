## The none toggle can restore an obsolete paint after external tool-option edits
- where: packages/editing/src/activePaints/activePaints.ts:195 (createActivePaints)
- scenario: Create active paints over a shared tool-options store and use its imperative methods without subscribing. Toggle a red fill to none, then set the shared fill to blue and then to none through tool options. Toggling again restores red even though the intervening blue write should have discarded the saved red.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: restore-cache invalidation only runs through consumer subscriptions
- confidence: sure

## Saved Boolean operands accept a source paint change in the default mode
- where: packages/editing/src/booleans/custom.ts:83 (commitBooleanPieces)
- scenario: Save operands for two red paths, compute pieces, then recolor one source blue before committing. With the default stroke mode, both operand paints are undefined and the commit deletes the edited source instead of returning operands-changed as documented.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/operands.ts
- size: function
- cause: stale-operand check only sees replacement paint synthesized from a stroke
- confidence: sure

## A paste that creates nothing can skip the omission callback
- where: packages/editing/src/clipboard/materializePaste.ts:50 (materializePaste)
- scenario: Supply onPasteOmitted and paste a snapshot into a custom adapter whose commitPaste returns an empty array without per-item reasons. The paste returns null with no callback, even though useClipboardOps promises to call it for a paste that makes nothing.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: callback is gated only on the number of omissions
- confidence: sure

## Polygon and star inserts disappear when carried across parallax planes
- where: packages/editing/src/deps/insert.ts:134 (kitData)
- scenario: With different parallax planes for the drawing and destination layers, carry a polygon or star onto the destination. insertExtentInPlane turns the radial geometry into a path when its bounds move or scale. kitData returns null for that geometry, so releasing the gesture creates no node despite the preview.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: insert data builder lacks a fitted-path branch
- confidence: sure

## Swapping the paint store and defaults together seeds the old colors
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:45 (ActivePaintsProvider)
- scenario: Rerender with a fresh empty values store and change defaults.fill from red to blue in that same render, with no initialFill. createActivePaints reads defaultsRef.current during render, when useLatest still holds red. The layout effect seeds red into the new store, and a later reset sets blue.
- evidence: read
- severity: low
- fix: packages/editing/src/activePaints/activePaints.ts
- size: function
- cause: initial defaults come from the last committed render
- confidence: sure

## Counting strokes drops visible marker-only operands
- where: packages/editing/src/booleans/operands.ts:60 (inkOf)
- scenario: Select a filled shape and a line with a visible marker that supplies its own paint, and with no ribbon paint. In include mode the line is rejected before the stroke region is measured. Union can report too few paths even though both nodes put ink on the canvas.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ribbon paint is used as a proxy for whether the whole stroke inks anything
- confidence: sure

## Merge combines separate bounds-relative gradients into one gradient
- where: packages/editing/src/booleans/booleans.ts:181 (planBooleanOp)
- scenario: Select two separated rectangles with the same bounds-relative red-to-blue gradient and run Merge. The keys compare equal and the result has one path spanning both rectangles. Its gradient spans the combined bounds, so each rectangle loses the gradient it originally wore.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fill key omits the coordinate frame of bounds-relative paints
- confidence: sure

## A refused clipboard paste advances the cascade and reports new IDs
- where: packages/editing/src/clipboard/clipboardOps.ts:102 (useClipboardOps)
- scenario: Copy a shape, make the scene read-only, and invoke the imperative Paste control. The scene adapter can return false from applyOps, but dispatchApplyBatch discards that result. The hook advances the paste run and can call onPaste with IDs the scene never inserted, so a later successful paste resumes one step too far.
- evidence: read
- severity: medium
- fix: packages/core/src/core/applyOps.ts
- size: function
- cause: dispatch result is discarded before recording paste success
- confidence: sure

## A refused Boolean batch reports an applied result
- where: packages/editing/src/booleans/commit.ts:71 (commitPieces)
- scenario: Use a custom Boolean adapter that reads two valid paths from the document and delegates writes to an OpsApplier. When the editor disables writes, that applier can return false while both paths remain readable. commitPieces returns the minted IDs and applyBooleanOp reports applied even though the sources stayed in place and no result exists.
- evidence: read
- severity: medium
- fix: packages/core/src/core/applyOps.ts, packages/editing/src/booleans/booleans.ts, packages/editing/src/booleans/custom.ts
- size: design
- cause: commit success is assumed from a dispatch that erases refusal
- confidence: sure

## Clipboard serialization changes can split the cascade for the same copy
- where: packages/editing/src/clipboard/clipboardOps.ts:83 (useClipboardOps)
- scenario: Copy using a custom JSON replacer, then rerender with a different replacer before the first in-memory paste. Cmd+V keys the copy using the text already written to the clipboard, while the imperative paste serializes the held items with the new replacer. Alternating the two routes resets the cascade even when both payloads revive to the same snapshot.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/useClipboard.ts
- size: function
- cause: wire identity is computed with paste-time options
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
packages/editing/src/cancelQuietly.ts
packages/editing/src/clipboard/clipboardOps.ts
packages/editing/src/clipboard/index.ts
packages/editing/src/clipboard/materializePaste.ts
packages/editing/src/clipboard/osClipboard.ts
packages/editing/src/clipboard/pasteRun.ts
packages/editing/src/clipboard/useClipboard.ts
packages/editing/src/clipboard/wireFormat.ts
packages/editing/src/deps/areaSelect.ts
packages/editing/src/deps/booleans.ts
packages/editing/src/deps/insert.ts
packages/editing/src/deps/lassoSelect.ts

<!-- done: 10 findings, files read: 28 -->
