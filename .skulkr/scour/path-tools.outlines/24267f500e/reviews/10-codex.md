## Repeated outline targets insert overlapping replacements
- where: packages/path-tools/src/outlines/replaceWithPaths.ts:23 (replaceWithPaths)
- scenario: Call applyCreateOutlines(adapter, [textId, textId]) with an ordinary text node. Both entries resolve the same original slot and schedule a delete and replacement. The second insert leaves an extra copy, while the map retains only the last replacement's IDs. The source should be converted once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source IDs are not deduplicated before building replacement ops
- confidence: sure

## A cut switches anchor paint between touching contours
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:37 (nearestOnOneSubpath)
- scenario: A compound path has two differently painted quadratic arcs with the same endpoints but different control points. Cut the first arc across its middle so the second rides along as an unsplit run. Both source subpaths score zero against the second arc's two anchors, and the first wins, so the second contour's piece takes the first's widths and colors. Carry the originating contour through the cut.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/cutJoin.ts
- size: design
- cause: source contour inferred from endpoint coordinates
- confidence: likely

## Release Compound loses anchor origins when empty close commands precede the first contour
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:29 (subpathOrigins)
- scenario: Release a compound path built with PathBuilder.close() followed by two ordinary contours with at least two anchors each. The splitter discards the empty prefix, but subpathOrigins advances its command cursor as if every original command occurred in an emitted piece. The second contour's M is treated as synthetic and loses its anchor paint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reconstructed offsets assume first piece never gained a move
- confidence: sure

## Cut at Crossings can remove dependent content
- where: packages/path-tools/src/pathCommands/cutJoin.ts:64 (snipAtCrossingsAction)
- scenario: Cut a path that is also the spine of a live Repeat Along Path effect. Deleting the original removes the live effect through the scene's removal closure. The command inserts the cut pieces alone. The dependent artwork should survive or the command should reject the destructive cut explicitly.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replacement deletes the source without handling its dependents
- confidence: sure

## Join drops vertex colors when the other path inherits a solid fill
- where: packages/path-tools/src/pathCommands/joinAnchorData.ts:19 (fillPaintOf)
- scenario: Join a path with per-anchor fill colors to a path with fill set to 'inherit' inside a group with a solid fill. The inherited paint resolves when drawing but fillPaintOf returns undefined, so joinedArray cannot fill the second path's color entries and the join loses the vertex-color channel. Read the effective fill before deriving its RGBA fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only object-form fills provide a base color
- confidence: sure

## Offset reassigns vertex paint when a generated contour starts at a different anchor
- where: packages/path-tools/src/pathCommands/simplifyOffset.ts:106 (offsetPathAction)
- scenario: Offset a variable-width polygon with miter corners. When the generated polygon has the same anchor count with a different first anchor or traversal, pathCopy keeps the original arrays by count and assigns widths and colors to unrelated corners. Offset should map the entries through the generated geometry or clear them when correspondence is unavailable.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/livePathEdit.ts
- size: function
- cause: matching anchor counts treated as matching anchor identity
- confidence: likely

## Knead can convert text without moving any of its outlines
- where: packages/path-tools/src/knead/knead.ts:114 (strokeFrom)
- scenario: Drag from outside a text node and release inside it in one final dab. The destination brush intersects its box, so conversion is journaled, but kneadPath weights only around the previous pointer location, which is out of reach. The text loses editability even though no glyph moved. Convert when the same dab can actually deform the text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text acquisition and deformation use different brush centers
- confidence: sure

## Outline Stroke remaps a box-relative gradient to the stroke outline's bounds
- where: packages/path-tools/src/outlines/outlineStroke.ts:75 (applyOutlineStroke)
- scenario: Outline a trimmed stroked line with a box-relative gradient. The renderer bakes the stroke's gradient against the source path box. The replacement uses the original gradient specification as fill on a narrower trimmed region, so the fill painter resolves it against different bounds and the colors shift. Bake the stroke paint in its original drawing frame.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: function
- cause: relative paint transferred without its reference box
- confidence: sure

## Outline Stroke loses rectangle-specific alignment after a transform
- where: packages/path-tools/src/outlines/outlineStroke.ts:68 (applyOutlineStroke)
- scenario: Outline an inner- or outer-aligned stroke on a rotated rectangle. The world path is already a polygon and the stroke helper's inverse transform cannot recover the rectangle representation that the renderer uses to shift its stroke centerline. The resulting outline uses generic contour alignment and can differ at corners. Build from the local rectangle as strokeRegionOfLocal does.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/outlines/createOutlines.ts, packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: design
- cause: outlining discards the local primitive before applying stroke geometry
- confidence: likely

## Undoing a spine swap can forget the original spine was already hidden
- where: packages/path-tools/src/pathEffects/hiding.ts:53 (takenOps)
- scenario: A hiding tween was made with a spine that was already hidden. Swap to another already-hidden spine and undo. The data op's inverse restores the old foundHidden index while the replacement is still the dependency. The dependency op's inverse then interprets that index as belonging to the replacement and strips it while switching back. Releasing the spine afterward can reveal the originally hidden path.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/spine.ts, packages/path-tools/src/pathEffects/retarget.ts
- size: function
- cause: setData captures its inverse before setDependsOn has remapped foundHidden
- confidence: likely

## Expand to Paths deletes effects that have no current output
- where: packages/path-tools/src/pathEffects/actions.ts:286 (expandOps)
- scenario: Set a tween to zero steps using the Steps field, then choose Expand to Paths. The effect yields no copies, but expandOps deletes it and the action can also delete the sources it hid. A later settings edit could have restored the artwork. An empty expansion should preserve the editable effect and its sources.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deletion planned independently of successful expansion
- confidence: sure

## Expand to Paths drops paint inherited from a container
- where: packages/path-tools/src/pathEffects/actions.ts:269 (expandedCopies)
- scenario: Expand a derived part whose fill is 'inherit' when the effect itself inherits a fill from its group. The derived painter resolves the two levels of inheritance, but expansion calls resolvePartPaint without the inherited paint. The inserted path has no fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing inherited paint argument
- confidence: sure

## Outline Stroke recolors explicitly painted marker heads
- where: packages/path-tools/src/outlines/outlineStroke.ts:75 (applyOutlineStroke)
- scenario: Outline a blue line with an arrowhead whose registered marker fill is red. strokeRegion unions the arrowhead with the blue ribbon, and the action assigns the entire union the blue line paint. Keep separately painted marker regions in their own paint.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: separately painted stroke components flattened to one painted region
- confidence: sure

## An overlay disabled by a rule closure requires two clicks to show
- where: packages/path-tools/src/overlays/showOverlay.ts:23 (overlayShown)
- scenario: Set the comb overlay's chrome rule to a when predicate that always returns false. The overlay is hidden, but the toggle shows as active because rulesExclusive treats predicates as opaque. The first click sets never and leaves the overlay hidden. The toggle should check whether the rule currently passes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rule overlap used as a visibility test
- confidence: sure

## Files read

packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/releaseCompound.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathCommands/turnedOrigins.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 14 findings, files read: 22 -->
