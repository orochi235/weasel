## Paint commit uses the inheritance links from before a reparent
- where: packages/editing/src/actions/edit/createPaintAction.ts:185 (onEnd)
- scenario: Start a red fill edit with a painted group and its inheriting child both targeted. Before committing, move the child under a different blue group. Rebase sees the child's current blue base, but its stale heir link still points at the targeted group. The action omits the child's red write because the old group will become red, leaving the child blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inheritance links excluded from commit rebase
- confidence: sure

## Duplicate shifts the pose but leaves projected geometry at the original coordinates
- where: packages/editing/src/actions/edit/duplicate.ts:49 (copySelection)
- scenario: A canvas uses the supported GeometryProjection seam for a mark whose painter draws its data-held path in stored coordinates, as in geometryContract.test.ts. Nudge moves both the pose and path. Duplicate by (10, 10) moves only the copied pose, so the copied path still draws over the source. Transform Again inherits the same omission when it repeats the duplicate.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/copySubtree.ts, packages/editing/src/actions/transformAgain/action.ts
- size: design
- cause: pose-only copy callback bypasses geometry projection
- confidence: sure

## Grouping cuts off paint inherited from the existing parent
- where: packages/editing/src/actions/edit/group.ts:107 (groupAction)
- scenario: Enter an SVG-imported group with a red fill and group two children whose fill is 'inherit', using the default group factory. The new intermediate group has empty data. Paint resolution stops there and both children lose their fill, even though their original red group still encloses them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new group defaults interrupt paint inheritance
- confidence: sure

## Ungroup changes the paint of children that inherit from the dissolved group
- where: packages/editing/src/actions/edit/group.ts:203 (ungroupOps)
- scenario: Ungroup an SVG-imported group that supplies a red fill and a stroke to children that declare 'inherit'. The children keep their declarations but resolve them against their new parent, so on an otherwise unstyled page their paint disappears. The dissolution needs to preserve the paint they were displaying.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparenting does not preserve resolved paint
- confidence: sure

## Select All keeps the old selection when the current view has no selectable content
- where: packages/editing/src/actions/edit/selectAll.ts:41 (selectAllAction)
- scenario: Select a mark, then invoke Select All in another view over the same selection that paints none of its layer. The candidate list is empty and the action leaves the previous mark selected, so the result still contains an ID outside the asking view and can remain available to edit commands.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty candidate list bypasses selection replacement
- confidence: sure

## A stroke-width preview hides later paint changes until commit
- where: packages/editing/src/actions/edit/createPaintAction.ts:110 (refreshPreviews)
- scenario: Drag the stroke-width slider on a blue stroke, then change that stroke's paint to red through another view of the same scene before releasing. The preview publishes a whole stroke made from the original blue stroke, and the preview publisher overlays that whole field, so the stroke stays visibly blue until release. Commit rebases onto the red stroke, making the preview and result disagree about a field the width edit leaves alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview merges against the start snapshot rather than live paint
- confidence: sure

## Paint commit forwards writes to targets locked during the gesture
- where: packages/editing/src/actions/edit/createPaintAction.ts:195 (onEnd)
- scenario: Begin editing fill opacity, lock the selected node's layer from another view, then release. The action still delivers a setData batch to the consumer's applyOps hook even though the same target would fail the action's enabled and start checks. The normal scene gate refuses the batch, but a consumer commit hook can persist or forward the forbidden write.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lock validation only runs before the gesture
- confidence: sure

## Files read

packages/editing/src/actions/edit/colorPaintState.ts
packages/editing/src/actions/edit/createPaintAction.ts
packages/editing/src/actions/edit/deselect.ts
packages/editing/src/actions/edit/duplicate.ts
packages/editing/src/actions/edit/group.ts
packages/editing/src/actions/edit/ingest.ts
packages/editing/src/actions/edit/nudge.ts
packages/editing/src/actions/edit/paintActionTestUtils.ts
packages/editing/src/actions/edit/paintInheritance.ts
packages/editing/src/actions/edit/selectAll.ts
packages/editing/src/actions/edit/setFill.ts
packages/editing/src/actions/edit/setFillOpacity.ts
packages/editing/src/actions/edit/setStroke.ts
packages/editing/src/actions/edit/setStrokeOpacity.ts
packages/editing/src/actions/edit/setStrokeWidth.ts
packages/editing/src/actions/edit/setVertexColor.ts
<!-- done: 7 findings, files read: 16 -->
