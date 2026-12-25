## Shift-pair folding misses equivalent key spellings
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:55 (isShiftTwin)
- scenario: Collapse `[*:*] keyDown(a)` and `[*:*] keyDown(A) +shift`. The matcher compares these key names case-insensitively, but the collapse compares them as distinct strings and leaves two rows instead of one optional-Shift row. The same happens with Escape and Esc.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/keyRouteGrammar.ts
- size: function
- cause: raw key spelling used for key identity
- confidence: sure

## Input route reflection omits gestures the matcher accepts
- where: packages/gestures/src/grammar/inputRoute.ts:34 (gestureOf)
- scenario: Pass the trackpad pinch sample with scale greater than 1 that the matcher accepts for `[*:*] pinch(out)`. Reflection returns null. It also falls through for matchable hover, key-held, carry, drop, and paste events.
- evidence: read
- severity: medium
- size: function
- cause: incomplete event dispatch switch
- confidence: sure

## Input route reflection treats a multitouch teardown as a start
- where: packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)
- scenario: Lift a finger to end a two-finger gesture. A multitouch event with two fingers and `end: 'commit'` is reflected as `multiTouch(2)`, although the matcher rejects all multitouch start specs for a teardown event and reflection should return null.
- evidence: read
- severity: low
- size: line
- cause: end marker ignored
- confidence: sure

## Context-menu descriptions omit keyboard and touch triggers
- where: packages/gestures/src/grammar/describeRoute.ts:176 (actionClause)
- scenario: Describe `[*:*] contextMenu` for a user who opens a menu with the ContextMenu key or an unhandled touch long press. Both can dispatch a context-menu request, but the description says the route fires when the user right-clicks.
- evidence: read
- severity: low
- size: line
- cause: event described as one input source
- confidence: sure

## Carry arguments close early before a plus sign in the payload type
- where: packages/gestures/src/grammar/routeGrammar.ts:209 (argClose)
- scenario: Bind a carry whose application-defined type is `Shapes (2D) + 3D`, via the documented `startCarry` type string and a matching `CarrySpec.types` entry. The formatter writes `[*:*] carry(Shapes (2D) + 3D)`. The parser closes at the inner parenthesis, tries to read the plus as a modifier, and throws. The complete parenthesized type should survive the round trip.
- evidence: read
- severity: low
- size: function
- cause: delimiter lookahead accepts a sigil without validating the suffix
- confidence: sure

## Target formatting cannot round-trip an affordance name containing a plus sign
- where: packages/gestures/src/grammar/routeGrammar.ts:153 (parseRoute)
- scenario: Route a click on an application layer whose widget affordance is `layer:search+replace`. The string target `affordance:layer:search+replace` works in the object spec, but the formatted route cuts the target at the plus and throws for unknown modifier `replace`, so the binding cannot be represented in route text.
- evidence: read
- severity: low
- size: design
- cause: target delimiters lack an escaped representation
- confidence: sure

## Hover leave descriptions omit the button exception at view boundaries
- where: packages/gestures/src/grammar/describeRoute.ts:93 (heldClause)
- scenario: Describe `[*:*] hover(leave) => kind:rect +held` on a surface with two views. Moving from a rect in one view to the other with no button down can fire the route, because the departing view emits an off event marked crossed and the matcher skips the held check. The description promises a held button unless the pointer leaves the surface, even though the pointer remains on it.
- evidence: read
- severity: low
- size: line
- cause: description equates leaving a view with leaving the surface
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
