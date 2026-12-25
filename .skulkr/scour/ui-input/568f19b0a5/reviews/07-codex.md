## Cancel cannot restore an explicit undefined whole value
- where: packages/ui-input/src/controlEdits.ts:224 (openEdit.cancel)
- scenario: A control editing an optional whole value starts at "red", previews "blue", then calls cancel(undefined) to put back an unset value. It sends "red" instead. The same whole edit accepts explicit undefined in commit, and its declared cancel contract distinguishes the supplied value from the default starting value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancel treats explicit undefined as omission
- confidence: sure

## A press released inside after dragging outside can be lost
- where: packages/ui-input/src/press.ts:28 (pressStep)
- scenario: A down on the button followed by move outside and up inside, with no intervening inside move, produces pressed false. The up already supplies the hit test and the down still belongs to this control, so this sequence meets the documented completion condition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release checks the previous move's held flag
- confidence: sure

## A disabled item reached during an Alt sweep joins the solo when enabled again
- where: packages/ui-input/src/selection.ts:263 (soloSweepFrom.reach)
- scenario: All three items start enabled. Reach A, disable B, reach B, re-enable B, then reach C. B is turned on along with A and C despite the only hit on B occurring while it was disabled. Reaching B again after re-enabling also returns early because the disabled hit recorded it in keep.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reach records a hit before checking live enablement
- confidence: sure

## Free slider movement still skips the step grid at an exact stop
- where: packages/ui-input/src/slider.ts:99 (sliderAt)
- scenario: On a linear 0–100 slider with step 10 and a stop at 25, a free drag to fraction 0.25 returns 25. A nearby free drag to 0.251 returns 30. Free movement should pass the stop by and use the step grid in both cases.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exact-stop shortcut ignores free
- confidence: sure

## An ordered slider can move backward on a forward arrow
- where: packages/ui-input/src/slider.ts:229 (sliderKey)
- scenario: A controlled slider has thumbs at 45 and 60, step 1, and stops at 40 and 70. ArrowRight on the first thumb asks for 70, clamps it to 59, then snaps it backward to 40 because that is the only stop inside the thumb's limits. A forward step with no reachable forward stop should leave the thumb in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordered stop fallback ignores step direction
- confidence: sure

## A separator can receive focus through tree navigation
- where: packages/ui-input/src/list.ts:126 (rowKey)
- scenario: A list's open branch has a heading as its first child and an enabled item as its next child. The caller uses canStop to exclude headings. ArrowDown skips the heading, but ArrowRight on the branch returns a move to the heading because the tree path never applies canStop.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/tree.ts
- size: function
- cause: tree target selection bypasses the list's focus predicate
- confidence: sure

## A grid key reports a move to the already focused item
- where: packages/ui-input/src/grid.ts:185 (rovingGridTarget)
- scenario: A row has one enabled item and two disabled items. With focus on the enabled item, ArrowRight wraps to that same item and returns its index. The grid helper promises null when focus does not move. ArrowDown at the same grid's bottom already returns null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: horizontal path passes through a wrapped same-item result
- confidence: sure

## A selection edit can lose the first change after reverting
- where: packages/ui-input/src/selection.ts:130 (createSelectionModel multiple edit)
- scenario: Begin a multiple-selection edit with A off, set A on, revert, then set A on again using the same handle. Revert reports the original selection but leaves the edit's working copy with A on. The next set emits nothing and A stays off. The single-selection implementation has the same stale working state, while the per-item implementation updates it via set.
- evidence: read
- severity: low
- fix:
- size: function
- cause: revert publishes the initial value without updating the working copy
- confidence: sure

## Files read

packages/ui-input/src/controlEdits.ts
packages/ui-input/src/createLiveSelectionModel.ts
packages/ui-input/src/cut.ts
packages/ui-input/src/edgeScroll.ts
packages/ui-input/src/grid.ts
packages/ui-input/src/heldAt.ts
packages/ui-input/src/index.ts
packages/ui-input/src/keySteps.ts
packages/ui-input/src/list.ts
packages/ui-input/src/pbt.fixture.ts
packages/ui-input/src/press.ts
packages/ui-input/src/reorder.ts
packages/ui-input/src/scheduler.ts
packages/ui-input/src/selection.ts
packages/ui-input/src/slider.ts
packages/ui-input/src/solo.ts
packages/ui-input/src/span.ts
packages/ui-input/src/spatial.ts
packages/ui-input/src/stepRepeat.ts
packages/ui-input/src/sweep.ts
packages/ui-input/src/tabOrder.ts
packages/ui-input/src/textCommit.ts
packages/ui-input/src/tree.ts
packages/ui-input/src/typeahead.ts
packages/ui-input/src/wheel.ts
<!-- done: 8 findings, files read: 25 -->
