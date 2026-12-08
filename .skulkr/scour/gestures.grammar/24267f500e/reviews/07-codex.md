## Wildcard idle phase is described as idle whenever any tool is idle
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: With the rect tool dragging and the select tool idle, the description of `[*:initial] click` says the binding fires while any tool is idle. The matcher requires every tool to be idle. Describe this phase as “no tool is mid-gesture.”
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: existential wording for a global absence check
- confidence: sure

## Hover descriptions misstate the pressed-button condition
- where: packages/gestures/src/grammar/describeRoute.ts:192 (actionClause)
- scenario: `[*:*] hover` is described as pointer movement anywhere although movement with a button down is filtered out. Conversely, `[*:*] hover(leave) +held` says a button must be held, but an off-surface event with a previous hit matches even after the button is released. The description should reflect the default and the off-surface exception in `matchSpec`.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: prose omits the default and applies the button filter to all hover events
- confidence: sure

## Reflected asterisk shortcuts become wildcard routes
- where: packages/gestures/src/grammar/routeGrammar.ts:363 (formatRoute)
- scenario: A binding made with `key('*')` has the concrete event key `*`. The routing inspector's `routesForSpec` passes that key to `formatRoute`, which emits bare `[*:*] keyDown`. The resulting description says “any key,” and copying the route into a binding override throws because it lacks a concrete key. The literal key and the wildcard need distinct representations across reflection and conversion.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/describeRoute.ts, packages/gestures/src/grammar/routeToSpec.ts, packages/gestures/src/ui/keySugar.ts, packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: literal asterisk and wildcard share the same argument value
- confidence: sure

## Five-finger bindings produce route strings the parser rejects
- where: packages/gestures/src/grammar/gestures.ts:84 (GESTURE_DESCRIPTORS)
- scenario: A five-finger touch or tap can match a spec with `fingers: 5`. The recognizer tracks the actual hand size and the matcher compares counts exactly. Reflection emits `[*:*] multiTouch(5)` or `[*:*] multiTouchTap(5)`, but both throw when parsed because the descriptors stop at four.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts
- size: design
- cause: fixed finger-count enumeration for an open-ended recognizer count
- confidence: sure

## Formatting exact targets can emit text that reparses as modifiers
- where: packages/gestures/src/grammar/routeGrammar.ts:161 (parseRoute)
- scenario: A valid click spec with `target: 'kind:C++'` matches a body whose kind is `C++`. Reflection emits `[*:*] click => kind:C++`. The parser stops the target at the first plus and throws while reading the first plus as a modifier sigil. A target ending in `+shift` can instead silently turn into a shorter target plus a Shift requirement.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: target text emitted verbatim despite modifier delimiters
- confidence: sure

## Route descriptions hide duplicate key modifiers that prevent binding
- where: packages/gestures/src/grammar/describeRoute.ts:141 (foldKeyRoute)
- scenario: `[*:*] keyDown(z?shift) +shift` is described as a working Shift-Z shortcut because folding keeps the outer requirement and silently discards the inline one. Passing the same parsed route to `routeToSpec` throws for the duplicate. The inspector should surface the invalid chord instead of describing when it supposedly fires.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/routeToSpec.ts
- size: function
- cause: description and conversion use different duplicate-modifier rules
- confidence: sure

## Files read
packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 6 findings, files read: 6 -->
