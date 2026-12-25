## Equivalent key names prevent shifted routes from collapsing
- where: packages/gestures/src/grammar/collapseShiftPairs.ts:54 (isShiftTwin)
- scenario: Collapse `[*:*] keyDown(a)` and `[*:*] keyDown(A) +shift`. The matcher compares keys case-insensitively, so these routes differ only in Shift, but the display keeps both because it compares the folded key strings exactly. `Esc` and `Escape` have the same problem.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/keyRouteGrammar.ts
- size: function
- cause: display equivalence uses source spelling
- confidence: sure

## Route descriptions mark the platform modifier as optional even when the route requires it
- where: packages/gestures/src/grammar/describeRoute.ts:223 (describeRouteParts)
- scenario: Describe `[*:*] click +mod ?ctrl`. The result says “Mod-clicks anywhere (Ctrl optional)”. On Windows and Linux Ctrl is required, as the same file's modifier glossary explains. The reverse combination `+ctrl ?mod` also labels the same physical key both required and optional off macOS.
- evidence: read
- severity: low
- size: function
- cause: prose treats platform aliases as independent keys
- confidence: sure

## Input route projection omits bindable event kinds
- where: packages/gestures/src/grammar/inputRoute.ts:34 (gestureOf)
- scenario: Pass a Safari trackpad pinch from `webkitPinch.ts` with scale 1.2, or a held-key down event from `overKeys.ts`. The function returns null although these events can start bindings and have concrete routes such as `[*:*] pinch(out)` and `[*:*] keyHeld(Space)`. Hover, paste, drop and carry start events are also absent from the projection even though their kinds have route descriptors and spec matchers.
- evidence: read
- severity: medium
- size: function
- cause: projection switch covers only a subset of bindable events
- confidence: sure

## Input route projection reports multitouch completion as a new gesture
- where: packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)
- scenario: Lift a finger to finish a two-finger gesture. The pointer recognizer emits a multitouch event with `fingers: 2, end: 'commit'`. Projection produces `[*:*] multiTouch(2)`, but `matchSpec` explicitly rejects completion events for that route. Cancellation has the same issue.
- evidence: read
- severity: medium
- size: line
- cause: projected multitouch kind ignores its completion marker
- confidence: sure

## Context menu descriptions omit keyboard invocation
- where: packages/gestures/src/grammar/describeRoute.ts:176 (actionClause)
- scenario: A focused canvas receives a native contextmenu event from the keyboard ContextMenu key. The dispatcher explicitly handles that path and can match `[*:*] contextMenu`, but the description says the binding fires when the user right-clicks.
- evidence: read
- severity: low
- size: line
- cause: gesture prose names a single physical trigger
- confidence: sure

## Parsed routes accept held-button constraints that conversion silently drops
- where: packages/gestures/src/grammar/routeGrammar.ts:101 (ParsedRoute)
- scenario: A caller constructing a parsed click route can set `held: 'required'` and pass it to either public conversion function. `formatRoute` outputs a click with `+held` that `parseRoute` rejects, while `routeToSpec` returns an ordinary click without the constraint. The type permits a field only hover routes implement.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeToSpec.ts, packages/gestures/src/grammar/collapseShiftPairs.ts, packages/gestures/src/grammar/inputRoute.ts, packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: hover-only field is shared by every gesture variant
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

<!-- done: 6 findings, files read: 10 -->
