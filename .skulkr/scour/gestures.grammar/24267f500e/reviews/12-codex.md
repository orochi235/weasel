## Pinch events have no input route
- where: packages/gestures/src/grammar/inputRoute.ts:22 (gestureOf)
- scenario: A pinch event with scale 1.1 matches a pinch-out spec, but inputRouteOf returns null instead of a pinch(out) route.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/inputRoute.ts
- size: line
- cause: missing pinch event case
- confidence: sure

## Key-held presses have no input route
- where: packages/gestures/src/grammar/inputRoute.ts:22 (gestureOf)
- scenario: A keyHeld event for Space in its down phase matches a Space key-held spec, but inputRouteOf returns null.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/inputRoute.ts
- size: line
- cause: missing keyHeld down event case
- confidence: sure

## Multitouch teardown appears as a matching gesture in the input route
- where: packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)
- scenario: Cancelling a two-finger gesture makes the pointer recognizer emit a multitouch event with end set to cancel. inputRouteOf returns multiTouch(2), although matchSpec rejects teardown for every multitouch spec.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/inputRoute.ts
- size: line
- cause: ignored multitouch end marker
- confidence: sure

## Hover events have no input route
- where: packages/gestures/src/grammar/inputRoute.ts:25 (gestureOf)
- scenario: Moving over the canvas without pressing a button dispatches a hover event that matches an unconstrained hover-move spec. inputRouteOf returns null, as it does for raw pointer moves that have no matching spec.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/inputRoute.ts
- size: function
- cause: missing hover event case
- confidence: sure

## A carry type containing a parenthesis before a plus sign cannot round-trip
- where: packages/gestures/src/grammar/routeGrammar.ts:209 (argClose)
- scenario: A carry spec with types ['Palette (Shapes) + Icons'] is legal and reflects to carry(Palette (Shapes) + Icons). The parser closes the slot after Shapes and throws on the trailing plus followed by a space. The full type should survive reflection.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/routeGrammar.ts
- size: function
- cause: closing parenthesis chosen from a single trailing character
- confidence: sure

## Hover wildcard descriptions omit leave events
- where: packages/gestures/src/grammar/describeRoute.ts:184 (actionClause)
- scenario: Describing [*:*] hover(*) produces the same prose as [*:*] hover, even though the descriptor defaults an omitted argument to move and the wildcard names both move and leave.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/describeRoute.ts
- size: function
- cause: wildcard treated as default motion in prose
- confidence: sure

## Arrival events have no input route
- where: packages/gestures/src/grammar/inputRoute.ts:22 (gestureOf)
- scenario: Pasting plain text dispatches a paste event that matches the built-in clipboard paste binding, but inputRouteOf returns null. The same default branch discards matching file drops and carry-enter events.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/inputRoute.ts
- size: function
- cause: missing paste, drop and carry event cases
- confidence: sure

## Shift pairs fail to collapse when key spellings differ
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:57 (isShiftTwin)
- scenario: Passing [*:*] keyDown(Esc) and [*:*] keyDown(Escape) +shift returns both rows. The matcher treats Esc and Escape as the same key, so the two routes differ only in Shift and should collapse. Lowercase and uppercase spellings of the same letter also miss the fold.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/collapseShiftPairs.ts
- size: function
- cause: raw key spelling comparison bypasses matcher normalization
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/collapseShiftPairs.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/inputRoute.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/modifierNames.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts
packages/gestures/src/grammar/specKinds.ts

<!-- done: 8 findings, files read: 10 -->
