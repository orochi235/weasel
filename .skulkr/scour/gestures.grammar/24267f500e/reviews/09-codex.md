## Matchable input events are omitted from input route projection
- where: packages/gestures/src/grammar/inputRoute.ts:22 (gestureOf)
- scenario: A Safari trackpad pinch with scale 1.1 matches a pinch-out spec, yet inputRouteOf returns null. Hover, held-key down, drop, carry, and paste events also fall through even when a corresponding spec matches.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: missing event arms
- confidence: sure

## Multitouch termination is projected as a fresh gesture
- where: packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)
- scenario: Lifting a finger at the end of a two-finger gesture emits a multitouch event with end set to commit. Its projected route is multiTouch(2), although the matcher rejects termination events for that spec.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: ignored termination flag
- confidence: sure

## Route parsing cuts off MIME arguments inside quoted parameters
- where: packages/gestures/src/grammar/routeGrammar.ts:209 (argClose)
- scenario: A paste filter written as `[*:*] paste(text/plain; name="draft (1)+notes.txt")` throws because the parser treats the filename's closing parenthesis as the end of the argument and reads `+notes` as a modifier. The runtime MIME matcher explicitly accepts parameterized filters and strips their parameters before matching.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: argument delimiter detection ignores quoted MIME parameters
- confidence: sure

## A pipe in a MIME parameter creates an unintended alternative filter
- where: packages/gestures/src/grammar/routeToSpec.ts:97 (mimeTypes)
- scenario: `[*:*] paste(text/plain; name="draft|notes.txt")` should filter on text/plain, as a spec with that one parameterized glob does. The route converter creates two globs and the second, `notes.txt"`, can match an unrelated carried type that the single glob rejects. It also changes the list passed to inspectors and specificity calculations.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unconditional pipe split inside quoted parameters
- confidence: sure

## Shift-pair display leaves equivalent key spellings as separate rows
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:54 (isShiftTwin)
- scenario: `[*:*] keyDown(Esc)` and `[*:*] keyDown(Escape) +shift` match the same key with complementary Shift requirements, yet both rows survive. The same happens for lowercase and uppercase spellings of a letter. The fold should produce one optional-Shift row.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: compares display spellings instead of matched key names
- confidence: sure

## Hover descriptions omit the default button restriction
- where: packages/gestures/src/grammar/describeRoute.ts:93 (heldClause)
- scenario: `[*:*] hover => selected-body` is described as firing whenever the pointer moves on a selected node, but a move with a button held fails unless the route uses `?held` or `+held`. The omission also hides the restriction on crossing away from a concrete target with the default leave route.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: absent held requirement rendered as unrestricted
- confidence: sure

## Context-menu descriptions only name right-click
- where: packages/gestures/src/grammar/describeRoute.ts:176 (actionClause)
- scenario: A user presses the ContextMenu key over a target eligible for `[*:*] contextMenu`. The resulting context-menu event can fire the binding, but the description tells users it fires when they right-click. A synthesized context menu from an unhandled long press also reaches this route.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: describes a single source of the normalized event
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
