## Releasing inside can miss a completed press after dragging outside
- where: packages/ui-input/src/press.ts:28 (pressStep)
- scenario: Press inside, move outside, then release at an inside coordinate before another move updates the held flag. The release supplies inside=true but is discarded because held is false. The down flag still records that the press originated on the control.
- evidence: read
- severity: low
- fix: packages/ui-input/src/press.ts
- size: line
- cause: release uses the previous move's inside state
- confidence: sure

## A whole-value edit cannot explicitly cancel to undefined
- where: packages/ui-input/src/controlEdits.ts:224 (openEdit)
- scenario: With a number-or-undefined value initially 1, preview 2 and call cancel(undefined) to clear the optional value. The host receives 1 instead. The whole-value edit supports undefined and commit already distinguishes an omitted argument from an explicit undefined.
- evidence: read
- severity: low
- fix: packages/ui-input/src/controlEdits.ts
- size: line
- cause: cancellation conflates omission and undefined
- confidence: sure

## Free slider movement still lands on an off-grid magnetic stop
- where: packages/ui-input/src/slider.ts:99 (sliderAt)
- scenario: Use a linear 0–10 slider with step 2 and a stop at 3. With free movement enabled, point exactly at 30% of the track. The result is 3 because the exact-stop shortcut still runs. It should use the step grid just as it does immediately beside the stop.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: line
- cause: exact-stop shortcut ignores free
- confidence: sure

## Repeated Greek sigma can stop cycling through matches
- where: packages/ui-input/src/typeahead.ts:61 (typeaheadStep)
- scenario: Type σ and then ς within the reset interval in a list with several labels beginning with sigma from the same case-insensitive search. Matching folds both characters to σ, but the repeat test sees different lowercase characters and searches for σσ instead of advancing to the next sigma label.
- evidence: read
- severity: low
- fix: packages/ui-input/src/typeahead.ts
- size: function
- cause: repeat detection and matching use different case equivalences
- confidence: sure

## Modified Space is consumed by an active typeahead search
- where: packages/ui-input/src/list.ts:129 (rowKey)
- scenario: While a row search is active, press Ctrl+Space with a focused row. The list returns a held typeahead action and adds a space, consuming the shortcut. The typeahead path for every other character leaves Ctrl, Command and Alt chords alone.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/list.ts
- size: line
- cause: special space path bypasses chord guards
- confidence: sure

## Grid navigation returns a target when focus would stay put
- where: packages/ui-input/src/grid.ts:185 (rovingGridTarget)
- scenario: In a grid with only one enabled tile, press Right on that tile. The list wraps to the same tile and the grid reports its index. The grid helper documents null when the key does not move focus. Home on the first tile and End on the last tile also return their current indices.
- evidence: read
- severity: low
- fix: packages/ui-input/src/grid.ts
- size: line
- cause: handled list action treated as a focus change
- confidence: sure

## Down then Up can return to the wrong column above a stretched row
- where: packages/ui-input/src/grid.ts:143 (itemUnder)
- scenario: Tile seven items in four columns with a filled last row. Down from index 2 lands on index 5, whose span overlaps index 1 and index 2 equally. Up then chooses index 1. The documented tie handling promises that Down then Up comes back, which cannot hold for both incoming columns with only the current index as input.
- evidence: read
- severity: low
- fix: packages/ui-input/src/grid.ts
- size: design
- cause: vertical navigation loses the originating column
- confidence: sure

## A frame sweep can show its terminal frame twice
- where: packages/ui-input/src/sweep.ts:167 (framesSweep)
- scenario: Walk all three passes of a 16.8 ms loop with a 16.8 ms frame interval. The third interval is tidied to 50.4 while the raw end is 50.400000000000006, so iteration yields both. Both render with the label 50.4 ms even though they represent the same terminal frame.
- evidence: read
- severity: low
- fix: packages/ui-input/src/sweep.ts
- size: function
- cause: frame samples and end compared at different rounding
- confidence: sure

## Limiting a custom sweep can break its scrubber and labels
- where: packages/ui-input/src/sweep.ts:183 (sweepUntil)
- scenario: Pass a class implementing Sweep whose at and label methods read a private field holding its values or formatter. Its walk works through the wrapper, but calling at or label on the returned object throws because those methods receive the wrapper as their receiver. The limited sweep should delegate to the original instance.
- evidence: read
- severity: low
- fix: packages/ui-input/src/sweep.ts
- size: line
- cause: unbound methods copied onto wrapper
- confidence: sure

## An Alt-sweep can later select an item that was disabled when reached
- where: packages/ui-input/src/selection.ts:263 (soloSweepFrom)
- scenario: Start a solo sweep on A with B and C initially enabled. Disable B before reach(B), re-enable it, then reach C without revisiting B. B is turned on alongside A and C because it was added to keep while disabled. The live enabled check meant the sweep could not select B on that visit.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: line
- cause: reach records the index before checking live eligibility
- confidence: sure

## Strict slider picking can return a stop outside its declared bounds
- where: packages/ui-input/src/slider.ts:94 (sliderAt)
- scenario: Use a stop table containing 0 and 10, then narrow an otherwise linear slider's allowed range to 2–10 while keeping the table. In strict mode a pointer at 2 picks 0, below the least value the pointer is allowed to pick. The eligible stop is 10.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/slider.ts
- size: function
- cause: strict attraction bypasses range filtering
- confidence: sure

## Tree arrows can move a row highlight onto an excluded child
- where: packages/ui-input/src/list.ts:124 (rowKey)
- scenario: Configure a tree list whose open branch has two visible children, with canStop false for the first and true for the second. Down from the branch skips the first child, but the opening arrow returns a move to it because the tree path ignores the same highlight rule.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/tree.ts
- size: function
- cause: tree movement lacks the row stop predicate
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

<!-- done: 12 findings, files read: 25 -->
