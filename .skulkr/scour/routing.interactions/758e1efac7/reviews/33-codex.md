## A carry can drop on a surface covered by its leave callback

- where: packages/routing/src/interactions/carry/carry.ts:140 (startCarry)
- scenario: Release from surface A directly over B. A's leave callback shows a blocking overlay over B as it clears its drag UI. B remains registered, so it receives enter and drop even though the overlay now wins the hit test.
- evidence: read
- severity: medium
- size: line
- cause: hit test cached across leave callback
- confidence: sure

## A missed release can apply a control edit at the subsequent hover point

- where: packages/routing/src/interactions/controlDrag/controlDrag.ts:124 (controlDragAction)
- scenario: Drag a slider thumb, release where the document misses pointerup, then move back across the slider without a button down. The action supplies the recovery move as the release and editRun places it when its point differs, committing a value the held pointer never dragged to. Commit the last live value when the release location is unknown.
- evidence: read
- severity: medium
- size: function
- cause: recovery hover supplied as release position
- confidence: sure

## A delegated control drag leaves the same press available to the source dispatcher

- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:192 (createControlDragInput)
- scenario: Use the returned start function from a press handler on a button outside the control root but inside a different dispatcher surface. The delegated drag starts and its session is registered on the control root. The press then bubbles to the button's surface, whose heldWithin check cannot see that session because the root is outside it. The second surface can therefore open its own action on the same press. The successful delegated start should mark the press taken, as the capture listener does.
- evidence: read
- severity: medium
- size: function
- cause: delegated path omits the early press claim
- confidence: sure

## Reverse app switching on macOS passes the reserved shortcut check

- where: packages/routing/src/interactions/browserReservedKeys.ts:45 (BROWSER_RESERVED_CHORDS)
- scenario: Declare an Apple key binding for Tab with mod and shift required, or with shift optional. The Cmd+Shift+Tab chord belongs to the macOS app switcher, but the table recognizes only its unshifted direction. A binding requiring Shift receives no reserved-chord diagnostic.
- evidence: read
- severity: low
- size: line
- cause: reverse app switch chord missing
- confidence: sure

## A closed shadow slot can make a sweep choose an item outside its surface

- where: packages/routing/src/interactions/sweep/sweep.ts:93 (itemOf)
- scenario: In a closed shadow root, place a slot inside the sweep surface and project a light DOM child with no sweep key into it. Put the shadow host inside an outer item recognized by keyOf. containsComposed accepts the projected child, but flatParentOf cannot follow its closed assigned slot. The search climbs through the light DOM host to the outer item and reaches a key outside the surface instead of stopping at the surface.
- evidence: read
- severity: low
- size: function
- cause: containment and ancestor walk disagree on closed slots
- confidence: sure

## A fast sweep can skip an item even when the item is much wider than the sample step

- where: packages/routing/src/interactions/sweep/sweep.ts:126 (travelFrom)
- scenario: Sweep diagonally over the corner of a normal 24 px toggle in a grid. The line cuts across only 2 px of the toggle before continuing to the next cell. If neither sample bounding that crossing lands in the toggle, enter never fires for it despite the documented guarantee for items crossed between moves.
- evidence: read
- severity: low
- size: design
- cause: point sampling misses short intersections
- confidence: sure

## A handle drag survives an exception from its start callback

- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:244 (useHandleDrag)
- scenario: A handle initializes its drag state in onStart and throws before initialization completes. The session is already installed and remains active, so later movement and release still call the edit callbacks, potentially committing a drag that failed to start. The threshold drag cancels the equivalent failed start.
- evidence: read
- severity: medium
- size: function
- cause: start callback runs after capture without rollback
- confidence: sure

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/controlDrag/controlDrag.ts
packages/routing/src/interactions/controlDrag/controlDragInput.ts
packages/routing/src/interactions/controlDrag/editRun.ts
packages/routing/src/interactions/controlDrag/index.ts
packages/routing/src/interactions/controlDrag/useControlDrags.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/layoutKeys.ts
packages/routing/src/interactions/pointerSession/escapeTakers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 7 findings, files read: 21 -->
