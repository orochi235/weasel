## Canceling to undefined restores the starting value instead
- where: packages/ui-input/src/controlEdits.ts:223 (openEdit)
- scenario: A whole-value edit of an optional setting starts at 10 and previews 20. Calling cancel(undefined) to clear the setting previews 10 instead. The whole-value commit path distinguishes omitted and explicit undefined already.
- evidence: read
- severity: low
- size: line
- cause: explicit undefined treated as omitted
- confidence: sure

## A press released inside can be discarded after dragging outside
- where: packages/ui-input/src/press.ts:28 (pressStep)
- scenario: Send down, move with inside false, then up with inside true without an intervening move. The press began and ended inside, but the stale held flag suppresses completion.
- evidence: read
- severity: medium
- size: line
- cause: release checks last move instead of the down flag
- confidence: sure

## Free slider movement still bypasses the step grid at an exact stop
- where: packages/ui-input/src/slider.ts:99 (sliderAt)
- scenario: On a linear 0–100 track with step 10, stop 25 and free true, a quarter-track pointer returns 25. The step grid should decide because free movement passes the stops by.
- evidence: read
- severity: medium
- size: line
- cause: exact-stop shortcut ignores free mode
- confidence: sure

## A thumb's own bounds can turn a stop step into an off-stop value
- where: packages/ui-input/src/slider.ts:224 (sliderKey)
- scenario: A thumb at 50 with stops [30, 50, 70] and bounds [20, 65] returns 65 on ArrowRight. The documented whole-stop movement should stay at 50 because there is no reachable higher stop.
- evidence: read
- severity: medium
- size: function
- cause: stops are selected before thumb limits are applied
- confidence: sure

## Sweep wrappers lose the original receiver of at and label
- where: packages/ui-input/src/sweep.ts:183 (sweepUntil)
- scenario: A class implementing Sweep keeps its samples and formatter in private fields and reads them from its at and label methods. Both work on the original instance. Calling either on the wrapper throws because the methods receive the wrapper as this.
- evidence: read
- severity: low
- size: line
- cause: copied methods lose their receiver
- confidence: sure

## Greek sigma variants match the same labels but cannot cycle them
- where: packages/ui-input/src/typeahead.ts:61 (typeaheadStep)
- scenario: In a list with labels Σάμος and Σέρρες, search with Σ and then ς within the timeout. Both keys fold to σ for matching, but the repeat check sees different lowercase characters, appends the second sigma, and searches for σσ instead of cycling to the other match.
- evidence: read
- severity: low
- size: function
- cause: cycling and matching use different case equivalence
- confidence: sure

## Reverting a per-item sweep can restore a removed item's state onto its neighbor
- where: packages/ui-input/src/selection.ts:190 (createEachSelectionModel)
- scenario: A SegmentedBar in each mode begins a live sweep with A on and B off, and the sweep leaves B off. A disappears from the items prop before cancellation, moving B to index 0. Reverting through the latest model calls B's handler with true, which is A's starting state. B should stay off.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/createLiveSelectionModel.ts, packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: press-time states restored by current index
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

<!-- done: 7 findings, files read: 25 -->
