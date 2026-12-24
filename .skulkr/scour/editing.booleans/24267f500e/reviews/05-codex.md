## Equivalent provider props can erase active paint edits
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:34 (ActivePaintsProvider)
- scenario: A host uses the provider's own store and passes an inline defaults object. The user picks a fill and focuses stroke. An unrelated parent update allocates an equivalent defaults object, causing the provider to replace the store and reset both the picked paint and focus. The edits should survive that render.
- evidence: read
- severity: medium
- fix: packages/editing/src/activePaints/ActivePaintsProvider.tsx
- size: function
- cause: store lifetime tied to prop reference identity
- confidence: sure

## Including strokes makes unpainted paths cut visible shapes
- where: packages/editing/src/booleans/operands.ts:52 (inkOf)
- scenario: Subtract a closed rectangle whose fill and stroke were both set to none from a filled rectangle using strokes include. The unpainted rectangle still supplies its full interior and cuts a hole. Include promises the region each operand paints, so that rectangle should supply no region.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/operands.ts
- size: function
- cause: no-stroke shortcut ignores absent fill
- confidence: sure

## Custom Boolean commit can delete edits made after operand resolution
- where: packages/editing/src/booleans/custom.ts:68 (commitBooleanPieces)
- scenario: A custom tool resolves operands for an asynchronous preview, then the host moves a source before committing the preview. The commit deletes the moved source and inserts geometry from its old position. Undo restores the moved source, showing that the deleted geometry differed from the geometry the tool processed. The commit should reject the stale operands or recompute against current sources.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/custom.ts, packages/editing/src/booleans/commit.ts
- size: design
- cause: operand snapshots carry no source revision
- confidence: sure

## Already-prefixed ClipboardItem flavors get prefixed twice
- where: packages/editing/src/clipboard/osClipboard.ts:35 (writeOsClipboard)
- scenario: A produceFlavors callback uses the exported WEASEL_CLIPBOARD_MIME_WEB key to supply a snapshot. The writer constructs a key with two web prefixes. The custom write fails and the fallback drops the very flavor that carries the full snapshot. Both exported spellings should lead to the same custom clipboard item type.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/osClipboard.ts
- size: line
- cause: unconditional prefix on nonstandard keys
- confidence: sure

## Clipboard sniffing rejects wire JSON that the parser accepts
- where: packages/editing/src/clipboard/wireFormat.ts:32 (sniffWeaselClipboardText)
- scenario: A host emits a versioned payload using a JSON serializer that escapes the W in the marker key as a Unicode escape. JSON.parse decodes the normal weaselClipboard key and parseWeaselClipboardText accepts it, while sniffing and SVG metadata extraction reject the same payload before parsing. Both paths should recognize the same marker.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/wireFormat.ts
- size: line
- cause: raw substring test on a decoded JSON key
- confidence: sure

## Short pencil trails close back to their start on commit
- where: packages/editing/src/deps/insert.ts:131 (kitData)
- scenario: Draw a quick pencil trail with three samples forming a V. The preview uses an open polyline. The committed polygon closes across the two ends and the stroke draws an extra segment. Two-sample trails also gain a closing segment that changes end-cap behavior. The short-trail fallback should preserve the open contour.
- evidence: read
- severity: medium
- fix: packages/editing/src/deps/insert.ts
- size: line
- cause: closed polygon builder used for pencil samples
- confidence: sure

## Declined insertions advance the palette
- where: packages/editing/src/deps/insert.ts:210 (make)
- scenario: A host supplies a factory that returns null when a custom placement is declined. A subsequent unstyled built-in insert takes the palette slot after the declined attempt. The documented insert sequence counts nodes actually inserted, so the declined attempt should leave the next slot available.
- evidence: read
- severity: low
- fix: packages/editing/src/deps/insert.ts
- size: line
- cause: sequence increment precedes the factory veto
- confidence: sure

## Merge separates equal fills built with different property order
- where: packages/editing/src/booleans/booleans.ts:176 (planBooleanOp)
- scenario: Merge two overlapping paths with the same solid color. One paint was constructed with kind before color and the other with color before kind, both valid Paint values. JSON.stringify produces distinct keys and the trimmed pieces remain separate, although Merge promises to unite pieces wearing the same fill.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/booleans.ts
- size: function
- cause: serialization order used as paint equality
- confidence: sure

## Deferred clipboard snapshot can replace the copied geometry with later edits
- where: packages/editing/src/clipboard/clipboardOps.ts:107 (flushedSnapshot)
- scenario: A React-state adapter pastes two shapes and cannot snapshot them until the state flushes. The user deletes one of the pasted shapes, then pastes again. The deferred snapshot finds the surviving shape and accepts the partial snapshot as all clipboard items. The deleted shape disappears from subsequent pastes even though the user never copied a new selection. Cascading should use a snapshot of what the paste inserted.
- evidence: read
- severity: medium
- fix: packages/editing/src/clipboard/clipboardOps.ts
- size: design
- cause: deferred snapshot reads live scene nodes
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

<!-- done: 9 findings, files read: 26 -->
