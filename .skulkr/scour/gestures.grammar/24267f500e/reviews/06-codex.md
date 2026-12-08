## The description of an any-channel idle route gives the wrong condition
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: Describing `[*:initial] wheel` says it fires while “any tool is idle.” If the pen is engaged and the rectangle tool is idle, the wording says it fires, but `matchPhase` requires zero engaged channels. It also matches when no tool is present.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wildcard channel uses the same subject for existential engagement and global idleness
- confidence: sure

## The hover-leave description says a button is required even when the pointer exits the surface
- where: packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)
- scenario: `[*:*] hover(leave) +held` is described as moving off the surface “with a button held.” Moving an unpressed pointer out of the surface after hovering matches it too. The runtime deliberately ignores the held requirement on an off-surface leave, as documented on HoverSpec.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one held clause is used for both on-surface motion and surface exits
- confidence: sure

## The modifier glossary omits the platform-key alias
- where: packages/gestures/src/grammar/describeRoute.ts:27 (ROUTE_FIELD_DEFINITIONS)
- scenario: The glossary says unlisted modifiers must not be held. For `[*:*] click +mod` the matcher requires Ctrl on Windows and Meta on macOS, even though neither physical modifier is separately listed. For `+mod ?ctrl` on Windows the glossary also implies Ctrl may be released, but the runtime requires it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical key requirements are described without resolving Mod
- confidence: sure

## Five-finger gestures work as specs and fail when authored as routes
- where: packages/gestures/src/grammar/gestures.ts:84 (GESTURE_DESCRIPTORS)
- scenario: The touch recognizer can report five fingers, and the matcher accepts `{ kind: 'multiTouchTap', fingers: 5 }`. Reflection emits `[*:*] multiTouchTap(5)` for that spec, but `parseRoute` rejects the emitted route. The same cap affects `multiTouch(5)`.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts
- size: function
- cause: the grammar enumerates only counts two through four
- confidence: sure

## A namespaced tool ID produces an unparseable phase atom
- where: packages/gestures/src/grammar/routeGrammar.ts:235 (parsePhaseAtom)
- scenario: A caller can register the tool ID `app:pen` and match a structured phase atom with channel `app:pen`. Reflecting that spec emits `[app:pen:engaged] wheel`. The parser rejects its second colon, so that named channel cannot be configured with a route string.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the phase parser treats every colon as a separator
- confidence: sure

## Key route descriptions silently resolve modifier duplicates that binding compilation rejects
- where: packages/gestures/src/grammar/describeRoute.ts:141 (foldKeyRoute)
- scenario: When a caller combines `keyDown(z?shift)` with `+shift`, the description presents a working Shift+Z binding because the outer requirement wins the fold. Converting the same parsed route with `routeToSpec` throws for the duplicate, so the described binding never fires.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeToSpec.ts
- size: function
- cause: display and compilation apply different duplicate-modifier rules
- confidence: sure

## A valid target kind containing punctuation is split into route modifiers
- where: packages/gestures/src/grammar/routeGrammar.ts:160 (parseRoute)
- scenario: A host can match a custom `kind:c++` target with a structured click spec. Reflection emits `[*:*] click => kind:c++`, but the parser truncates the target to `kind:c` and throws while reading the remaining plus signs as modifier sigils.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the target slot has no way to spell embedded modifier sigils
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 7 findings, files read: 6 -->
