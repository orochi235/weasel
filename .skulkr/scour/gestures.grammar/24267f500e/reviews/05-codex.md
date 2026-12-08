## Hover-leave descriptions incorrectly require a held button when the pointer exits the surface
- where: packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)
- scenario: Describe `[*:*] hover(leave) +held`. The description says the user moves off the surface with a button held, but an off-surface event with a previous hover matches even when no button is held.
- evidence: read `matchSpec` in `packages/gestures/src/ui/match.ts`, whose hover branch skips the held check for `e.off`; `HoverSpec.held` explicitly documents that leaving the surface is a leave regardless of held state.
- severity: low
- fix:
- size: function
- cause: unconditional held clause on hover leave
- confidence: sure

## Wildcard idle descriptions give the wrong condition when one tool is engaged
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: Describe `[*:initial] keyDown(Escape)` while rect is engaged and another tool is idle. The description says the route fires while any tool is idle, but the runtime rejects it as long as any tool is engaged.
- evidence: read `matchPhaseAtom` in `packages/gestures/src/ui/match.ts`, which implements wildcard initial as an empty engaged-channel set.
- severity: low
- fix:
- size: line
- cause: existential phrasing for an empty-set test
- confidence: sure

## A registered tool ID containing a colon cannot survive route serialization
- where: packages/gestures/src/grammar/routeGrammar.ts:272 (formatPhaseAtom)
- scenario: Register a tool with ID `app:rect` and give a click spec the phase atom `{ channel: 'app:rect', phase: 'engaged' }`. The spec can match, but reflection emits `[app:rect:engaged] click`, which throws when parsed.
- evidence: read `validateId` in `packages/routing/src/tools/defineTool.ts`, which accepts the ID, and `routesForSpec` in `packages/routing/src/tools/routing/reflection/registry.ts`, which calls `formatRoute`. `parsePhaseAtom` rejects its output for having multiple colons.
- severity: medium
- fix:
- size: function
- cause: phase separator also accepted inside registered channel IDs
- confidence: sure

## A target kind containing a plus sign breaks reflected routes
- where: packages/gestures/src/grammar/routeGrammar.ts:161 (parseRoute)
- scenario: Reflect a click spec targeting `kind:c++`, such as a C++ node in a diagram. The spec matches a classified event with `bodyKind: 'c++'`, but the emitted `[*:*] click => kind:c++` throws because the first plus is read as a modifier sigil.
- evidence: read `parseTargetSpec` and `matchTarget` in `packages/gestures/src/ui/matchTarget.ts`, which accept and compare the full kind. Reflection preserves that target and `formatRoute` emits it verbatim, but the parser's target regex stops before the first plus.
- severity: medium
- fix:
- size: design
- cause: target serialization has no quoting for modifier delimiters
- confidence: sure

## Five-finger gestures match as specs but cannot be written as routes
- where: packages/gestures/src/grammar/gestures.ts:84 (GESTURE_DESCRIPTORS)
- scenario: Use a five-finger tap on a touchscreen. A `{ kind: 'multiTouchTap', fingers: 5 }` spec can match it, but the equivalent `[*:*] multiTouchTap(5)` is rejected, including when produced by reflection. The same restriction affects `multiTouch(5)`.
- evidence: read `pointerRecognizer.ts` and `multiTouch.ts` under `packages/gestures/src/recognizer/`, where emitted counts use the live hand size and tap episode peak without a four-finger cap. The matcher's multis use exact counts, and the descriptor lists only 2, 3 and 4.
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts, packages/gestures/docs/guides/matching-routes.md
- size: function
- cause: finite grammar enumeration for uncapped runtime counts
- confidence: sure

## A literal asterisk key reflects as an any-key route
- where: packages/gestures/src/grammar/routeGrammar.ts:362 (formatRoute)
- scenario: Reflect a key binding for `{ kind: 'key', key: '*', mods: { shift: true } }`, such as a shortcut on Shift+8. The reflected string is `[*:*] keyDown +shift`. Its description says any key, and converting the string back to a spec throws. Manually writing `keyDown(*) +shift` has the same problem.
- evidence: read `routeArgsForSpec` in `packages/routing/src/tools/routing/reflection/registry.ts`, which passes the literal key through. `formatRoute` elides it as the default wildcard, and `routeToSpec` discards the wildcard before the key mini-grammar can see it.
- severity: medium
- fix: packages/gestures/src/grammar/routeToSpec.ts, packages/gestures/src/grammar/keyRouteGrammar.ts, packages/gestures/src/grammar/describeRoute.ts, packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: identical string representation for literal key and wildcard
- confidence: sure

## Shift-pair collapse misses key routes that spell another optional modifier in different slots
- where: packages/gestures/src/grammar/routeGrammar.ts:313 (isShiftTwin)
- scenario: Collapse `[*:*] keyDown(a?alt)` and `[*:*] keyDown(a) ?alt +shift`. Both specs allow Alt and differ only in Shift, yet the shortcut list keeps both instead of emitting one route with optional Shift.
- evidence: read `routeToSpec`, which merges optional modifiers from both slots into the same runtime map. `isShiftTwin` compares raw args and only compares the outer modifier maps.
- severity: low
- fix:
- size: function
- cause: shift comparison uses syntax before key modifier normalization
- confidence: sure

## A free carry argument can be truncated at a closing parenthesis in its payload type
- where: packages/gestures/src/grammar/routeGrammar.ts:212 (argClose)
- scenario: A host starts a carry with a custom type `Palette (Shapes) Item` and uses that exact type in its carry spec. Reflection emits `[*:*] carry(Palette (Shapes) Item)`. Parsing stops at the parenthesis before the space and rejects the remaining `Item)`, so the same filter cannot be recovered from the reflected route.
- evidence: read `CarryPayload` in `packages/routing/src/interactions/carry/carry.ts`, `matchArrival` in `packages/gestures/src/ui/match.ts`, and `mimeMatchesGlob` in `packages/gestures/src/ui/ingestTypes.ts`. These pass through and compare the string, while reflection emits it verbatim and `argClose` commits to the first nonempty candidate before whitespace without checking the suffix.
- severity: low
- fix:
- size: function
- cause: argument scanning commits before checking the rest of the route
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 8 findings, files read: 6 -->
