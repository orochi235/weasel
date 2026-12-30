## Active paints restore a stale color after external writes while unsubscribed
- where: packages/editing/src/activePaints/activePaints.ts:196 (createActivePaints)
- scenario: Create active paints over shared tool options with a red fill and a white default, toggle the fill to none, then use the shared tool options to set it to blue and back to none while no UI is subscribed. The next toggle restores red. The external blue write should have cleared the saved red, so the toggle should fall back to white.
- evidence: read
- severity: low
- fix: packages/editing/src/activePaints/ActivePaintsProvider.tsx
- size: design
- cause: saved paint invalidation depends on consumer subscriptions
- confidence: sure

## Saved custom Boolean operands accept source paint edits
- where: packages/editing/src/booleans/custom.ts:83 (commitBooleanPieces)
- scenario: Resolve two filled shapes with the default stroke mode for a custom Boolean preview, recolor one shape, then commit the saved pieces. Both saved and current operand paints are undefined despite the recolor, so the commit replaces the sources. The documented result when source paint changes is operands-changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation compares only the optional stroke-derived result paint
- confidence: sure

## Counting strokes drops visible marker-only operands
- where: packages/editing/src/booleans/operands.ts:60 (inkOf)
- scenario: Import a path with fill="none", stroke="none", and a marker with its own solid fill, as in packages/svg/src/unpack/unpackFiles.fit.test.ts. Intersect it with a rectangle covering the marker using strokes: 'include'. The operand is discarded because its stroke has no line paint, even though the marker covers visible area and should participate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line paint is used as a prerequisite for marker ink
- confidence: sure

## Boolean replacement reports minted IDs after the scene rejects the batch
- where: packages/editing/src/booleans/commit.ts:71 (commitPieces)
- scenario: Apply a Boolean operation through a scene-backed adapter whose applyOps returns false because the scene refused the batch. The original nodes remain, yet applyBooleanOp and commitBooleanPieces report applied with IDs that do not exist. Callers should receive a failed or noop result.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/booleans.ts, packages/editing/src/booleans/custom.ts, packages/core/src/core/applyOps.ts
- size: design
- cause: the batch dispatcher discards the scene's refusal result
- confidence: sure

## Paste reports success and advances the cascade when its batch is refused
- where: packages/editing/src/clipboard/clipboardOps.ts:102 (useClipboardOps)
- scenario: Paste a snapshot through a sceneToAdapter whose scene refuses the batch and returns false. onPaste receives IDs for nodes that were never inserted, and the next successful paste uses an extra cascade step. The callback and cascade update should occur only after the nodes were inserted.
- evidence: read
- severity: medium
- fix: packages/core/src/core/applyOps.ts
- size: function
- cause: dispatchApplyBatch discards the adapter result
- confidence: sure

## A custom clipboard serializer can split one copy into two cascade runs
- where: packages/editing/src/clipboard/clipboardOps.ts:83 (keyOf)
- scenario: Provide produceFlavors that wraps the copy with buildWeaselClipboardText and a custom JSON replacer, for example to serialize typed array fields as arrays, and register the matching ingestion handler. Paste via the hook and then via OS paste into the same document without a point. The hook keys the original items with the default codec while ingestion keys the actual wire nodes, so the second paste restarts at the first offset. Both pastes should advance the same run.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/useClipboard.ts, packages/editing/src/clipboard/pasteRun.ts
- size: design
- cause: paste identity is derived by reserializing independently of the actual clipboard flavor
- confidence: sure

## Paste omission callback can invalidate the selection snapshot used for undo
- where: packages/editing/src/clipboard/materializePaste.ts:50 (materializePaste)
- scenario: Paste a snapshot that produces a shape but omits an edge. A caller's onPasteOmitted selects the existing objects it wants the user to inspect. This callback runs before dispatch, but the paste op still captures the selection from before the callback. Undo restores that older selection instead of the one immediately before the paste batch.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/clipboardOps.ts, packages/editing/src/ingest/weaselJsonHandler.ts
- size: function
- cause: an external callback runs between selection capture and commit
- confidence: sure

## Polygon and star insertion fails across parallax planes
- where: packages/editing/src/deps/insert.ts:162 (kitData)
- scenario: Drag a polygon or star with the stock factory from one coordinate plane into a landing layer whose plane has a different mapping. insertExtentInPlane converts the transformed polygon or star into geometry.kind 'path', which kitData falls through and rejects as an unknown insert. The transformed shape should be inserted in the landing plane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the stock factory omits a geometry variant returned by plane conversion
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
<!-- done: 8 findings, files read: 28 -->
