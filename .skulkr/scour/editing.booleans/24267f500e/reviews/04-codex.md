## An explicit paint change leaves an old none-toggle restore value armed
- where: packages/editing/src/activePaints/activePaints.ts:144 (toggleNone)
- scenario: Toggle a red fill to none, pick blue, then explicitly set fill to none through setFill. The next toggle restores red from the earlier cycle. The current none was set explicitly, so the toggle should use the default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restore memory survives intervening writes
- confidence: sure

## Rendering the provider seeds an external store before React commits it
- where: packages/editing/src/activePaints/ActivePaintsProvider.tsx:39 (ActivePaintsProvider)
- scenario: Render the provider with an empty shared ToolOptionValues and a custom initial fill in a subtree that suspends. createActivePaints synchronously installs the custom fill and notifies existing store subscribers. If React abandons that render, tools using the shared store still draw with the abandoned provider's fill.
- evidence: read
- severity: medium
- fix: packages/editing/src/activePaints/activePaints.ts
- size: design
- cause: external store initialization inside useMemo
- confidence: sure

## Merge splits visually identical solid fills
- where: packages/editing/src/booleans/booleans.ts:176 (planBooleanOp)
- scenario: Merge two partly overlapping white rectangles, one using the CSS color white and the other #fff. The visible pieces stay separate because the serialized color strings differ. The paint package's paintKey already identifies these as the same solid.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw JSON used as paint identity
- confidence: sure

## A Boolean operation drops the ink of an explicitly painted marker on a paintless line
- where: packages/editing/src/booleans/operands.ts:52 (inkOf)
- scenario: Give an unfilled line a stroke with a width and no paint, and an end marker with its own red fill. Renderers draw the marker. Union with a rectangle using strokes include passes only the open line to the geometry operation, so the red marker contributes no area and can disappear when the line is replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/strokeRegion.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: missing ribbon paint treated as missing marker ink
- confidence: sure

## A stroke-only closed shape with no surviving ribbon contributes its whole interior
- where: packages/editing/src/booleans/operands.ts:55 (inkOf)
- scenario: Union a filled rectangle with a separate unfilled circle whose painted stroke has width zero, using strokes include. strokeRegion returns an empty polygon, then inkOf substitutes the closed circle path. The Boolean geometry includes an entire disk where that operand paints nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty stroke region falls back to raw path
- confidence: sure

## A saved Boolean plan can overwrite later edits to its inputs
- where: packages/editing/src/booleans/custom.ts:57 (commitBooleanPieces)
- scenario: Keep a planShapeBuilder plan of two overlapping boxes for a face preview, move a source box, then call the plan's commit. The result still uses the old cuts, but commitPieces deletes the current boxes. If a source was deleted instead, the scene adapter can throw while minting the result. The commit needs to validate the source snapshot before replacing anything.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/commit.ts, packages/path-tools/src/shapeBuilder/shapeBuilder.ts
- size: design
- cause: unchecked gap between operand resolution and commit
- confidence: sure

## The Boolean adapter type permits a commit with no mutation implementation
- where: packages/editing/src/booleans/booleans.ts:86 (BooleansAdapter)
- scenario: Implement the required adapter methods for a two-rectangle preview, then pass that same typed adapter to applyBooleanOp. The commit falls back to applying ops directly and calls its absent removeNode. An adapter intended for preview should be accepted there, and a commit should require applyOps or the mutators its ops use.
- evidence: read
- severity: medium
- fix: packages/editing/src/booleans/commit.ts, packages/editing/src/booleans/custom.ts, packages/editing/src/booleans/useBooleans.ts
- size: design
- cause: both mutation strategies are optional
- confidence: sure

## A second paste before the first insert flushes uses local poses as world poses
- where: packages/editing/src/clipboard/clipboardOps.ts:71 (useClipboardOps)
- scenario: With a React-state adapter applying ops at the end of the event, call paste twice from one Duplicate Twice command. The first paste lands in a translated container. Its ids cannot be snapshotted yet, so the second passes the first paste's local created nodes to commitPaste as a world-space snapshot. With cascade placement this produces the wrong position, and created nodes also need not have the adapter's snapshot format.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: created nodes substituted for unresolved snapshot
- confidence: sure

## An older copy can retry its OS write after a newer copy
- where: packages/editing/src/clipboard/osClipboard.ts:55 (writeOsClipboard)
- scenario: Copy A using the supported promised SVG flavor, then copy B while A's flavor is pending. B writes successfully. If A's SVG producer rejects afterward, A can issue a fresh clipboard write with its remaining flavors. A later OS paste can then return A while in-memory paste returns B.
- evidence: read
- severity: medium
- fix: packages/editing/src/clipboard/useClipboard.ts
- size: function
- cause: asynchronous retries lack copy ownership
- confidence: likely

## A three-sample pencil stroke closes in the committed node
- where: packages/editing/src/deps/insert.ts:131 (kitData)
- scenario: Finish a fast pencil drag with three noncollinear dispatcher samples. The preview draws an open polyline, but the commit uses polygonFromPoints, which closes it. The saved stroke draws an extra segment from the release point to the press point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closed polygon builder used for short pencil trail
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

<!-- done: 10 findings, files read: 26 -->
