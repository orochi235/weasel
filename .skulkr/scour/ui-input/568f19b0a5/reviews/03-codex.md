## Free slider motion can still bypass the step grid at a stop
- where: packages/ui-input/src/slider.ts:99 (sliderAt)
- scenario: On a linear 0–100 Slider with step 10 and a magnetic stop at 25, a free drag at fraction 0.25 returns 25. With the stop bypassed, the same pointer should snap to 30. The Slider forwards its free flag from useSpan.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional exact-stop shortcut
- confidence: sure

## A bounded keyboard step can invent a value between stops
- where: packages/ui-input/src/slider.ts:225 (sliderKey)
- scenario: With stops 0, 4, and 8, a thumb at 4 with bounds [0, 6] returns 6 on ArrowRight. The thumb has no reachable stop in that direction and should stay at 4. Without ordered mode the result of the bounds clamp skips the later stop check altogether.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stops resolved before thumb bounds
- confidence: sure

## A press released inside can be lost after the last move was outside
- where: packages/ui-input/src/press.ts:28 (pressStep)
- scenario: Press a HUD button, drag outside, then release inside with no intervening inside move delivered. The up event supplies inside=true but held still reflects the previous move, so the press is lost even though it started and ended on the button.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale move state used for release
- confidence: sure

## AltGr characters cannot reach row typeahead
- where: packages/ui-input/src/list.ts:131 (rowKey)
- scenario: On a layout where AltGr types @ using a Ctrl+Alt keydown, a typeahead-enabled row list with an @team label discards the printable key. The event's modifier state needs to distinguish AltGraph input from shortcuts.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: AltGraph treated as a shortcut chord
- confidence: sure

## Cancel ignores an explicit undefined replacement for a whole value
- where: packages/ui-input/src/controlEdits.ts:224 (openEdit)
- scenario: An Edit<string | undefined> begins at a named option and previews another option. Calling cancel(undefined) to restore the empty option instead previews the original named option. The whole-value commit path already distinguishes an explicit undefined from an omitted argument.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted argument conflated with undefined value
- confidence: sure

## Value-backed selection edits keep the abandoned selection after revert
- where: packages/ui-input/src/selection.ts:130 (createSelectionModel)
- scenario: Start a multiple selection edit with A off, set A on, revert, then set A on again using the same edit. The owner gets A on and then A off, but the second set is suppressed because working still contains A. Single-value edits have the same problem at line 164. Per-item edits update working as they revert.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: revert reports without resetting working selection
- confidence: sure

## An Alt-sweep can remember a segment reached while disabled
- where: packages/ui-input/src/selection.ts:263 (soloSweepFrom)
- scenario: Start an Alt-sweep on A with A and B enabled. Disable B before calling reach(B), then enable it before reaching C. The disabled visit already added B to keep, so reaching C turns B on alongside A and C. B was unavailable at its only visit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: eligibility checked after recording reach
- confidence: sure

## Repeated Greek sigma can fail to cycle matching rows
- where: packages/ui-input/src/typeahead.ts:61 (typeaheadStep)
- scenario: Type σ then its uppercase form Σ and matches cycle, but type σ then final sigma ς and the buffer becomes σς. Both forms fold to σ for label matching, so the same case-insensitive search character is interpreted as two different characters by the cycle check.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cycle detection and matching use different case folding
- confidence: sure

## A frame walk can emit two copies of the final frame
- where: packages/ui-input/src/sweep.ts:170 (framesSweep)
- scenario: Walk a 16.1 ms clock with loop=3, passes='all', and every=16.1. The third interval tidies to 48.3 while the run end remains 48.300000000000004. The walk emits both, creating an extra final sample for a single frame boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sample and endpoint use different rounding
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

<!-- done: 9 findings, files read: 25 -->
