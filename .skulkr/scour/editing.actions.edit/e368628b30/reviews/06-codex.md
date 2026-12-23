## Painting three selected generations breaks the innermost node's inheritance
- where: packages/editing/src/actions/edit/createPaintAction.ts:102 (writeFor)
- scenario: Target a red group, its subgroup with fill set to inherit, and an inheriting mark in that subgroup using setFill's explicit ids and blue. The subgroup skips its write because the outer group's pending blue matches. The mark interprets that skipped write as the subgroup keeping its old red, so it stores explicit blue. A later change to the outer group's fill no longer reaches the mark.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipped write conflated with unchanged effective paint
- confidence: sure

## Reparenting during a paint gesture can cause commit to skip a target
- where: packages/editing/src/actions/edit/createPaintAction.ts:185 (onEnd)
- scenario: Start painting a red group and its inheriting mark blue using explicit ids. Before committing, reparent the mark into another red group. Commit reads the mark's current red base but still uses its original parent's pending blue to suppress its write. The explicitly targeted mark stays red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inheritance links are not rebased
- confidence: sure

## Ungroup removes the source of an inheriting child's paint
- where: packages/editing/src/actions/edit/group.ts:204 (ungroupOps)
- scenario: Ungroup a red group containing a path with fill set to inherit. The path is reparented with its pose preserved, but its fill still says inherit. At the root it loses its red fill, despite Ungroup promising to preserve what is shown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparent preserves pose without preserving inherited paint
- confidence: sure

## Grouping a child can cut off its inherited paint
- where: packages/editing/src/actions/edit/group.ts:119 (groupAction)
- scenario: Group an inheriting path within its red parent. The default new group's empty data becomes the path's nearest paint source. The path loses its red fill because an absent fill stops the inheritance walk.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new structural group interrupts paint inheritance
- confidence: sure

## Duplicating a derived mark alone leaves its copy over the original
- where: packages/editing/src/actions/edit/duplicate.ts:56 (copySelection)
- scenario: Duplicate only a mark with the pose derivation used by the link in packages/editing/src/integration/interactions/actions/pageStructure.test.ts, whose derivePose returns its dependency's pose. Duplicate translates the copy's authored pose, but copyOps retains the link to the uncopied source. Reading the copy's effective pose returns the source pose again, so the requested offset vanishes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: offset applied to a pose overridden by derivation
- confidence: sure

## Changing an inheriting stroke's width discards unpainted stroke settings
- where: packages/editing/src/actions/edit/paintInheritance.ts:21 (paintBaseOf)
- scenario: Set width on a child with stroke set to inherit from a group whose stroke has no paint and declares a round cap and a dash. The paint resolver collapses that unpainted stroke to null, and setStrokeWidth writes a record with only the new width. Applying a color later exposes the lost cap and dash, though an ordinary width edit preserves both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rendered stroke used as the editable stroke record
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

<!-- done: 6 findings, files read: 16 -->
