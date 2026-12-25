## A whole-value edit cannot explicitly cancel to undefined
- where: packages/ui-input/src/controlEdits.ts:223 (openEdit)
- scenario: A control editing an optional value starts at "old", previews "new", then calls cancel(undefined) to restore an unset value. The rollback writes "old" because explicit undefined is treated as an omitted argument, although commit distinguishes those two calls for whole values.
- evidence: read
- severity: low
- size: line
- cause: inconsistent optional argument detection
- confidence: sure

## Releasing back on a button can lose the press
- where: packages/ui-input/src/press.ts:28 (pressStep)
- scenario: Press a HUD button, move outside, and release inside with no intervening inside move delivered. The up event reports inside, but held is false from the last move, so the release fails to press the button even though down began there.
- evidence: read
- severity: medium
- size: line
- cause: release consults the last move's hit state
- confidence: sure

## Free slider movement can still land on an off-grid stop
- where: packages/ui-input/src/slider.ts:99 (sliderAt)
- scenario: On a linear 0–100 slider with a step of 10 and a magnetic stop at 25, a free drag to fraction 0.25 returns 25. The exact-stop shortcut bypasses the step grid even with free enabled.
- evidence: read
- severity: medium
- size: line
- cause: exact-stop check bypasses the free flag
- confidence: sure

## Stepped sweeps omit an aligned decimal endpoint after subtracting a nonzero start
- where: packages/ui-input/src/sweep.ts:72 (rangeSweep)
- scenario: rangeSweep({ from: 10, to: 10.1, step: 0.1 }) walks only 10 and at(1) returns 10. Subtracting the endpoints gives about 0.09999999999999964, and the quotient's cleanup tolerance is too small to account for the subtraction at the scale of the endpoints. The sweep should include the single step to 10.1.
- evidence: read
- severity: medium
- size: function
- cause: endpoint subtraction error measured at the quotient's scale
- confidence: sure

## A sweep wrapper calls the original methods with the wrong receiver
- where: packages/ui-input/src/sweep.ts:183 (sweepUntil)
- scenario: A typed class implements Sweep<number> with at() reading a private range field and label() reading a private unit field. After sweepUntil wraps it, walk works, but wrapped.at(0.5) and wrapped.label(5) throw because the wrapper lacks those private fields. Both methods should answer through the original instance.
- evidence: read
- severity: low
- size: line
- cause: unbound method forwarding
- confidence: sure

## Reverted value-based selection edits continue from stale state
- where: packages/ui-input/src/selection.ts:130 (createSelectionModel)
- scenario: Begin a multiple selection edit with nothing selected, set A on, revert, then set B on with the same edit before a render. The callbacks report [A], [], then [A, B] because revert reports the initial array without resetting working. The next set should report [B]. Single selection similarly suppresses a second set of A after reverting to null, while the per-item model updates its working state on revert.
- evidence: read
- severity: low
- size: function
- cause: rollback leaves the working selection unchanged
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
<!-- done: 6 findings, files read: 25 -->
