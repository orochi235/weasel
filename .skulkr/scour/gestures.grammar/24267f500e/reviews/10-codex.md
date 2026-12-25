## Key folding treats Esc and Escape as different keys
- where: packages/gestures/src/grammar/keyRouteGrammar.ts:105 (foldKeyRoute)
- scenario: Pass `[*:*] keyDown(Esc)` and `[*:*] keyDown(Escape) +shift` to collapseShiftPairs. Both convert to the Escape event key, but the folded args remain Esc and Escape, so the pair stays separate instead of collapsing to optional Shift.
- evidence: read
- severity: low
- fix:
- size: line
- cause: alias normalization discards the resolved name when no escape is needed
- confidence: sure

## Input route reflection drops routable event kinds
- where: packages/gestures/src/grammar/inputRoute.ts:34 (gestureOf)
- scenario: Pass a Safari trackpad pinch with scale 1.1 to inputRouteOf. A pinch(out) spec can match it, but reflection returns null. Hover, held-key, carry, drop and paste events also fall through despite having spec kinds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete input-event dispatch table
- confidence: sure

## Multitouch teardown reflects as a gesture that can start
- where: packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)
- scenario: Lift a finger to end a two-finger gesture. The recognizer's multitouch event with `end: 'commit'` reflects as `[*:*] multiTouch(2)`, even though matchSpec rejects that ending event for every multiTouch spec. An event that only closes the running gesture should have no starting route.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: multitouch end marker ignored
- confidence: sure

## Shift-pair collapse misses ordinary uppercase key names
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:54 (isShiftTwin)
- scenario: Collapse `[*:*] keyDown(a)` and `[*:*] keyDown(A) +shift`, as written for lowercase and Shift-uppercase keyboard input. The matcher compares keys case-insensitively, so the pair differs only by Shift, but the display keeps two entries.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive key comparison
- confidence: sure

## Reordering a phase list prevents Shift-pair collapse
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:66 (samePhases)
- scenario: Collapse `[initial,engaged] click` and `[engaged,initial] click +shift`. The matcher accepts the same phases for both lists because it uses union semantics, but the display keeps two entries because the atoms appear in a different order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: positional comparison of a phase union
- confidence: sure

## Context-menu descriptions promise only a right-click
- where: packages/gestures/src/grammar/describeRoute.ts:177 (actionClause)
- scenario: Describe `[*:*] contextMenu` for an action bound to context-menu requests. The text says the user right-clicks, although a ContextMenu key request produces the same event and matches the route.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/describeRoute.test.ts
- size: line
- cause: one event source used as the gesture name
- confidence: sure

## A key route description omits the modifier key’s own matching exception
- where: packages/gestures/src/grammar/describeRoute.ts:27 (ROUTE_FIELD_DEFINITIONS)
- scenario: Inspect `[*:*] keyHeld(Shift)` with the exported modifier help. It says unlisted modifiers must not be held, but holding Shift sets shiftKey and still matches because matchSpec makes the pressed modifier's own flag optional. Readers cannot infer why the route fires with Shift held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: modifier help omits the key-event exception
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

<!-- done: 7 findings, files read: 10 -->
