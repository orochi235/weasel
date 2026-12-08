## Unconstrained phase is described as requiring a tool
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: Describe an ambient `[*:*] keyDown(Escape)` binding. The tooltip says it fires “while any tool is in any phase,” even though the binding fires with no active or owning tool. The description should express that the phase is unrestricted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wildcard channel rendered as a tool subject
- confidence: sure

## Any-channel initial is described as any tool being idle
- where: packages/gestures/src/grammar/describeRoute.ts:95 (phaseAtomParts)
- scenario: Pan is engaged and another tool is idle. The description for `[*:initial] wheel` says “while any tool is idle,” but `matchPhaseAtom` accepts it only when the engaged-channel set is empty. The description should say that no tool is engaged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: existential wording used for a no-engagement check
- confidence: sure

## Hover leave description promises a held-button check on surface exit
- where: packages/gestures/src/grammar/describeRoute.ts:192 (actionClause)
- scenario: With a previous hover sample present, an off-surface hover event with no button pressed matches `[*:*] hover(leave) +held`. The description says this route fires when the pointer moves off the surface “with a button held.” The off-surface path in `matchSpec` skips the held check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prose omits the surface-exit exception documented by HoverSpec
- confidence: sure

## Namespaced tool IDs cannot be used in phase atoms
- where: packages/gestures/src/grammar/routeGrammar.ts:238 (parsePhaseAtom)
- scenario: A binding watches `annotations:text`, the tool ID registered in `packages/labkit/src/annotations/markTools.ts`. A structured phase atom with that channel works in `matchPhase`, and `formatPhaseAtom` emits `annotations:text:engaged`. Parsing the resulting route throws because the parser splits on every colon. The phase value can be read after the final colon so the registered ID survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: colon split assumes all tool IDs are unqualified
- confidence: sure

## A reflected asterisk shortcut is formatted as an unrestricted key route
- where: packages/gestures/src/grammar/routeGrammar.ts:363 (formatRoute)
- scenario: Reflect a binding with `{ kind: 'key', key: '*' }`, such as one created with `key('*')`. `routesForSpec` passes the literal asterisk to `formatRoute` as the arg. The formatter elides it, producing `[*:*] keyDown`, which the inspector describes as “presses any key.” The original binding matches only the asterisk. Reflection needs a distinct literal encoding or an explicit unrepresentable result.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/registry.ts, packages/gestures/src/grammar/describeRoute.ts, packages/gestures/src/grammar/routeToSpec.ts
- size: design
- cause: literal key and wildcard share the same string sentinel
- confidence: sure

## A key route with a duplicate modifier is described as a working binding
- where: packages/gestures/src/grammar/describeRoute.ts:147 (foldKeyRoute)
- scenario: Parse and describe `[*:*] keyDown(z?shift) +shift`. The description and inspector report a Shift+Z binding, but `bindingSpec` throws because `routeToSpec` rejects the duplicated Shift declaration. Both paths should agree on whether the route represents a binding.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeToSpec.ts, packages/devtools/src/views/GestureRoute.tsx
- size: function
- cause: the description silently merges a modifier the converter rejects
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 6 findings, files read: 6 -->
