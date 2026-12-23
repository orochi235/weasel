## A paint commit can omit an explicit child edit after the child stops inheriting
- where: packages/editing/src/actions/edit/createPaintAction.ts:119 (rebase)
- scenario: Target a blue group and its inheriting child for a red fill. During the gesture another edit gives the child its own green fill. Commit refreshes the green child base but retains its old inheritance link. The group will become red, so the link suppresses the child's red write and leaves it green.
- evidence: read
- severity: medium
- size: function
- cause: inheritance links retained across commit rebasing
- confidence: sure

## Ungrouping nested selected groups moves inner members to the top of the stack
- where: packages/editing/src/actions/edit/group.ts:201 (ungroupOps)
- scenario: Select both a root group and a group nested directly inside it, with an unrelated overlapping root above them. Ungroup sends the inner group's children to the root list using the inner group as their slot anchor. That group is never a root sibling, so slot resolution finds neither an anchor nor a nonnegative ordinal and appends the children above the unrelated root.
- evidence: read
- severity: medium
- size: function
- cause: placement anchor belongs to the dissolving parent
- confidence: sure

## Ungrouping removes the paint from children that inherit it from the group
- where: packages/editing/src/actions/edit/group.ts:204 (ungroupOps)
- scenario: A root group supplies a blue fill to a child whose fill is 'inherit'. Ungroup preserves the child's world pose but moves it to the root with 'inherit' still set, so the blue fill resolves to none. The released child should retain its displayed fill.
- evidence: read
- severity: medium
- size: function
- cause: reparenting changes the paint inheritance source
- confidence: sure

## Grouping can hide a member's inherited paint behind the new container
- where: packages/editing/src/actions/edit/group.ts:109 (groupAction.run)
- scenario: Inside an entered group with a blue fill, select two marks whose fills are 'inherit' and group them. The new inner group has empty data with the default factory. Inheritance stops at that group, whose absent fill resolves to none, so the previously blue marks disappear if they have no stroke.
- evidence: read
- severity: medium
- size: function
- cause: new container interrupts inherited paint
- confidence: sure

## Editing an inherited unpainted stroke discards its saved width and style
- where: packages/editing/src/actions/edit/paintInheritance.ts:20 (paintBaseOf)
- scenario: Give a group a wide dashed stroke, then set its stroke paint to None. Set Stroke preserves the width and dash on the group. Repaint a child whose stroke is 'inherit'. Its base is resolved through the rendering helper, which collapses the group's unpainted stroke record to null. The child gets a hairline without the dash instead of retaining the inherited width and dash when it supplies its own paint.
- evidence: read
- severity: medium
- size: function
- cause: render-time stroke resolution drops unpainted style needed for editing
- confidence: sure

## Select All keeps an out-of-view selection when the view has no eligible content
- where: packages/editing/src/actions/edit/selectAll.ts:41 (selectAllAction)
- scenario: Select a mark in one canvas view, then invoke Select All in a view of the same scene that paints none of the mark's layer and has no eligible marks of its own. The action computes an empty selection and returns without applying it. The old mark remains selected and is still an operand for a subsequent Delete.
- evidence: read
- severity: medium
- size: line
- cause: empty result bypasses selection replacement
- confidence: sure

## A paint gesture can submit writes to a node locked after the gesture starts
- where: packages/editing/src/actions/edit/createPaintAction.ts:179 (onEnd)
- scenario: Begin changing the opacity of an unlocked mark, then lock it through the scene while the ongoing action is open. Commit rebases the paint and still submits the setData operation. The scene's lock guard refuses the write, whereas the paint action's start path already handles a locked target by declining the edit.
- evidence: read
- severity: medium
- size: line
- cause: lock state is checked only at gesture start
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
