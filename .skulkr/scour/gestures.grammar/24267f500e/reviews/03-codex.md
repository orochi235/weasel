## Wildcard idle descriptions say one idle tool is enough
- where: packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)
- scenario: Describe `[*:initial] wheel` while the pen tool is engaged and the selection tool is idle. The sentence says the route fires while “any tool is idle,” but the wildcard initial check fails whenever even one channel is engaged. The description should say that no tool is mid-gesture.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: shared wildcard subject for existential and global phase checks
- confidence: sure

## Hover descriptions misstate when a pressed button affects matching
- where: packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)
- scenario: The description of `[*:*] hover(leave) +held` says the pointer leaves the surface “with a button held.” A pointer leaving the surface without a button held also fires because off-surface events bypass the held check. In the other direction, the description of plain `hover` omits that a button held during a move prevents a match.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: button wording omits the default and the surface-exit exception
- confidence: sure

## A space before the phase colon silently binds the wrong channel
- where: packages/gestures/src/grammar/routeGrammar.ts:249 (parsePhaseAtom)
- scenario: A host with tool id `rect` accepts `[rect :initial] wheel` but stores the channel as `"rect "`. While `rect` is engaged, the wheel route still fires because the matcher looks for a different channel. Whitespace around the separator should either preserve the channel name or produce a parse error if disallowed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the parser trims each whole atom but preserves whitespace next to the colon
- confidence: sure

## Formatting a target kind can turn its suffix into a required modifier
- where: packages/gestures/src/grammar/routeGrammar.ts:368 (formatRoute)
- scenario: A custom node with body kind `widget+shift` matches a direct click spec targeting `kind:widget+shift`. Reflection passes that exact target to `formatRoute`, which emits `[*:*] click => kind:widget+shift`. Reading the emitted route as a binding instead requires Shift on a node of kind `widget`. Formatting should preserve the target or explicitly signal that it cannot be expressed.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: target strings are emitted verbatim although the parser treats modifier sigils as delimiters
- confidence: sure

## Primary-button drag descriptions omit the required button
- where: packages/gestures/src/grammar/describeRoute.ts:200 (actionClause)
- scenario: A shortcut list describes `[*:*] drag` as firing when the user “drags anywhere.” A middle-button drag anywhere fails to match it because the omitted argument resolves to primary. The list should say the primary button is required, as it identifies the button for middle and secondary routes.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: primary is the only button choice with no description
- confidence: sure

## Key descriptions present a duplicate modifier route as executable
- where: packages/gestures/src/grammar/describeRoute.ts:141 (foldKeyRoute)
- scenario: A route preview parses `[*:*] keyDown(z?shift) +shift` and describes it as pressing z while holding Shift. Saving the same route as a binding throws because the key argument and modifier slot both name Shift. The description should surface that conflict instead of resolving it silently.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: description folding keeps the outer modifier while conversion rejects duplicate declarations
- confidence: sure

## Files read

packages/gestures/src/grammar/canonicalModifiers.ts
packages/gestures/src/grammar/describeRoute.ts
packages/gestures/src/grammar/gestures.ts
packages/gestures/src/grammar/keyRouteGrammar.ts
packages/gestures/src/grammar/routeGrammar.ts
packages/gestures/src/grammar/routeToSpec.ts

<!-- done: 6 findings, files read: 6 -->
