## Wildcard-channel idle descriptions imply a route can fire while another tool is engaged
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: Describe `[*:initial] click` while one tool is idle and a second tool is dragging. The description says it fires while “any tool is idle,” but the matcher requires the engaged-channel set to be empty. The description should say that no tool is mid-gesture.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: existential wording for an empty-set condition
- confidence: sure

## The asterisk key becomes a wildcard only when it has no inline optional modifiers
- where: packages/gestures/src/grammar/routeToSpec.ts:28 (routeToSpec)
- scenario: `[*:*] keyDown(*) ?shift` throws that a concrete key is needed, while `[*:*] keyDown(*?shift)` compiles to the literal asterisk key with optional Shift. A caller using a numpad asterisk can lose the binding by moving the same modifier to the outer slot or by removing it to require an unmodified asterisk. The grammar should distinguish a literal asterisk consistently from an omitted key.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts, packages/gestures/src/grammar/describeRoute.ts
- size: design
- cause: bare asterisk doubles as the omitted-key sentinel
- confidence: sure

## Hover-leave descriptions promise a button condition that surface exits bypass
- where: packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)
- scenario: Describe `[*:*] hover(leave) +held`. The description says it fires when the pointer moves off the surface “with a button held.” An off-surface hover event with a previous target and no button held still matches, because matchSpec checks held state only when the event is on the surface. The description should reflect the surface-exit behavior.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: description applies the held filter to all leave events
- confidence: sure

## Five-finger gestures work as specs but fail to parse as routes
- where: packages/gestures/src/grammar/gestures.ts:84 (GESTURE_DESCRIPTORS)
- scenario: A touch surface can emit a five-finger multitouch event or tap, and a spec with `fingers: 5` matches it. Reflection emits `[*:*] multiTouch(5)` or `[*:*] multiTouchTap(5)`, but parsing either fails because the grammar enumerates only two through four. The route should accept a count the recognizer and matcher support.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts
- size: design
- cause: fixed count enumeration over an unbounded recognizer count
- confidence: sure

## Formatting a runtime binding with an empty phase list emits an invalid route
- where: packages/gestures/src/grammar/routeGrammar.ts:357 (formatRoute)
- scenario: Reflect a click binding with `phase: []` through `routesForSpec`. The matcher accepts the spec in every phase, but reflection passes its empty list to the formatter, which emits `[] click`. Parsing that string throws. Formatting this input should preserve the unrestricted match as `[*:*] click`.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: empty runtime phase list serialized without normalization
- confidence: sure

## Context-menu descriptions say a menu opens even when the route suppresses it
- where: packages/gestures/src/grammar/describeRoute.ts:183 (actionClause)
- scenario: Bind `[*:*] contextMenu => empty` to an action that clears selection. A right-click on empty canvas runs the action and the dispatcher suppresses the browser menu, but the description says the route fires when the user opens the context menu. It should describe the input that requests a menu.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: describes the browser default action instead of the triggering input
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 6 findings, files read: 6 -->
