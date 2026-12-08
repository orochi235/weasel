## The route description reverses the any-channel idle condition
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: With the select tool idle and the hand tool dragging, `[*:initial] wheel` is described as firing while “any tool is idle.” The matcher requires zero engaged channels, so this route is suppressed until every tool is idle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Existential wording for an aggregate phase check
- confidence: sure

## Hover-leave descriptions apply the held-button rule to surface exits
- where: packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)
- scenario: The description of `[*:*] hover(leave) +held` says the pointer must move off the surface with a button held. A surface exit with no button held matches too because `matchSpec` skips the held check for an off-surface event. For a targeted route the held rule applies to crossing onto another target, and the surface-exit exception still applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Button condition applied uniformly to moves and exits
- confidence: sure

## Describing a duplicate key modifier makes a rejected route look executable
- where: packages/gestures/src/grammar/describeRoute.ts:141 (foldKeyRoute)
- scenario: `parseRoute('[*:*] keyDown(z?shift) +shift')` succeeds. The description tells the inspector reader that the route fires on Shift-Z, since the fold retains required Shift. Passing those same parsed slots to `routeToSpec` throws because both slots name Shift.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/keyRouteGrammar.ts, packages/gestures/src/grammar/routeToSpec.ts
- size: function
- cause: Key modifier validation differs between description and conversion
- confidence: sure

## The parser rejects the documented empty-channel shorthand
- where: packages/gestures/src/grammar/routeGrammar.ts:252 (parsePhaseAtom)
- scenario: The matching-routes guide says an atom with no tool ID before the colon refers to the binding's owning tool. `[:engaged] keyDown(Escape)` instead throws “empty channel before ':'.” Following the guide should produce the same self-channel atom as `[engaged]`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Empty channel rejected before shorthand resolution
- confidence: sure

## Target names can silently turn into modifier requirements
- where: packages/gestures/src/grammar/routeGrammar.ts:161 (parseRoute)
- scenario: A click spec targeting a custom kind named `rating+shift` matches that exact kind without modifiers. Its reflected route is `[*:*] click => kind:rating+shift`. Copying the route into a binding instead targets kind `rating` and requires Shift. An exact target containing an embedded reserved sigil such as `kind:vendor@2` also fails to read back, even though its target does not start with a reserved prefix.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Target names and modifier tokens share unescaped delimiters
- confidence: sure

## A registered tool ID containing a colon produces an unreadable phase route
- where: packages/gestures/src/grammar/routeGrammar.ts:272 (formatPhaseAtom)
- scenario: A host registers tool `app:rect` and writes a wheel binding with a phase atom for that tool's engaged state. The spec matches an engaged channel named `app:rect`, and the reflected route prints `[app:rect:engaged] wheel`. Reading that route throws because the phase atom has multiple colons.
- evidence: read
- severity: low
- fix:
- size: design
- cause: Channel IDs are emitted without escaping phase delimiters
- confidence: sure

## Reflection loses the asterisk key when formatting a key binding
- where: packages/gestures/src/grammar/routeGrammar.ts:363 (formatRoute)
- scenario: A runtime key spec for the asterisk key with Shift required matches Shift+8 on a US layout. Reflection passes its literal `*` into the formatter, which emits `[*:*] keyDown +shift` as though it had received the wildcard sentinel. The resulting description says any key with Shift, and copying the route as an override throws for lack of a concrete key.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: Literal key and wildcard share a string sentinel
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 7 findings, files read: 6 -->
