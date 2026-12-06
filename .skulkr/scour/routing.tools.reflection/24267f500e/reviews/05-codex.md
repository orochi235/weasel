## Mixed-file drops can tie despite disjoint MIME filters
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:100 (typesMeet)
- scenario: Two same-tier drop bindings accept image/png and application/pdf respectively. Dropping a PNG and a PDF together satisfies both bindings because the matcher tests each binding against all items. The checker requires the two filters to share a MIME and misses the tie.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item-level overlap used for an event-level match
- confidence: sure

## Conflict reporting can recurse indefinitely on circular binding params
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: Two bindings of one action use separate parameter objects that each hold a reference back to themselves. Matching bindings with these params send sameParams around the same pair of objects until it throws a RangeError during conflict reporting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive comparison without cycle detection
- confidence: sure

## Shadow warnings reverse the winner for view-scoped lower-tier bindings
- where: packages/routing/src/tools/routing/reflection/shadows.ts:24 (bothMatch)
- scenario: An unscoped hotkey-tier action and an active tool binding limited to the inspector view use the same key. The checker says the hotkey action goes first, but the dispatcher puts bindings naming the current view ahead of every unscoped binding, regardless of tier.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow detection ignores view precedence
- confidence: sure

## Shadow detection treats the literal asterisk key as a wildcard
- where: packages/routing/src/tools/routing/reflection/shadows.ts:51 (pressesMeet)
- scenario: A hotkey-tier action bound to the literal key '*' is compared with an active tool bound to 'x', with the same modifiers. The checker warns of shadowing even though the keyboard matcher compares '*' literally.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wildcard interpretation shared across gesture kinds
- confidence: sure

## A hotkey action can shadow a selected shape through overlapping target forms
- where: packages/routing/src/tools/routing/reflection/shadows.ts:32 (targetsMeet)
- scenario: A hotkey-tier click action targets kind:rect and an active tool's click binding targets selected-body. On a selected rectangle both match and the hotkey action wins, but the checker treats the different target strings as mutually exclusive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target spelling equality used in place of overlap
- confidence: sure

## Held-modifier tools are checked with the wrong modifier requirements
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:319 (findScopedConflicts)
- scenario: An Alt-held tool and a Space-held tool both declare bare clicks. The hotkey-scope pass reports a tie on an unmodified click, but both tools can be held only with Alt down. Dispatch widens the Alt-held tool's binding, while the Space-held tool still rejects Alt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conflict pass compares authored specs instead of held specs
- confidence: sure

## Tool bindings inherit action eligibility at dispatch but lose it in conflict checks
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:278 (findScopedConflicts)
- scenario: Two ambient contributions bind the same Escape spec to registered actions gated to mutually exclusive modes. The checker reports a declaration-order conflict because it associates rules with the owners of default bindings only. The dispatcher looks up the action named by each contribution binding and can never admit both.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: action eligibility attached to owner rather than binding action
- confidence: sure

## Conflict checks miss overlaps introduced by rebound modifier roles
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:268 (findScopedConflicts)
- scenario: A hotkey-tier drag accepts optional Alt for a modifier role rebound to Shift. An active tool binds a Shift-required drag. The dispatcher widens the hotkey binding to accept Shift on the press, so it shadows the active tool on Shift-drag. The checker compares the authored modifiers and misses the shadow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing dispatch-time role modifier projection
- confidence: sure

## Pairwise view overlap can produce a conflict no single view can trigger
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:122 (findConflictsKeyed)
- scenario: Three ambient bindings use the same key with views [a,b], [b,c], and [a,c]. The checker produces one conflict naming all three. Each real view admits only two bindings, so it should report the three distinct pairs.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pairwise cliques substituted for a shared runtime state
- confidence: sure

## One held-tool tie suppresses unrelated shadows between the same owners
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:327 (findScopedConflicts)
- scenario: A Space-held tool and a hotkey-tier action both bind bare X and also bind Y, with the action's Y requiring Shift and the tool's Y allowing it optionally. The X tie suppresses the entire owner pair, so Shift+Y shadowing while the tool is active is never reported.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: shadow deduplication uses owner IDs instead of binding IDs
- confidence: sure

## Empty phase lists render as invalid routes
- where: packages/routing/src/tools/routing/reflection/registry.ts:183 (phaseAtomsForSpec)
- scenario: A caller sets phase to [] to impose no phase constraint, which matchPhase explicitly supports. routesForSpec emits [] followed by the gesture, but parseRoute rejects empty phase lists. A list of those display routes also throws when passed to collapseShiftPairs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty phase list passed through to the formatter
- confidence: sure

## Tool IDs containing a colon cannot address their own named phase channel
- where: packages/routing/src/tools/defineTool.ts:14 (validateId)
- scenario: defineTool accepts an ID such as editor:pen even though its validation promises a grammar-usable channel ID. A route that names that tool's engaged channel, [editor:pen:engaged] click, is rejected for having multiple colons. The same problem occurs with IDs containing a comma or closing bracket.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validation omits phase delimiters
- confidence: sure

## Action variants hide live shortcuts that use other parameters
- where: packages/routing/src/tools/describeShortcuts.ts:154 (describeShortcuts)
- scenario: An action defines a palette variant with params { axis: 'x' } and binds V with { axis: 'y' }. V routes normally, but the sheet only makes rows for variants and filters every candidate through the x params. The live V shortcut disappears instead of being listed under the action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no fallback for bindings unmatched by presentation variants
- confidence: sure

## Physical key conflicts are missed on layouts and shifted keycaps
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:74 (argKeysOf)
- scenario: One binding names key '1' and code Digit1 with Shift required, and another names key '!' with Shift required. Shift+1 on a US keyboard satisfies both, but the checker associates Digit1 only with the unshifted '1' and never places the two bindings together. The same problem occurs when a physical letter code types a different letter on AZERTY.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: physical key expansion assumes the unshifted Latin key value
- confidence: sure

## Platform-copy folding suppresses duplicates that tie on both platforms
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:204 (foldPlatformCopies)
- scenario: One action declares two X bindings with equal params. One requires Mod and allows Ctrl and Meta optionally, while the other requires Ctrl and allows Meta optionally. They tie with Ctrl+Meta+X on a Mac and with Ctrl+X elsewhere. The checker folds the pair to one row before recording either platform, even though its documented exception applies only to pairs tying on one platform.
- evidence: read
- severity: low
- fix:
- size: function
- cause: platform-copy fold runs before measuring platform coverage
- confidence: sure

## Platform deduplication treats different object-valued parameters as equal
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: One action binds Mod+X with a Set containing the first target ID in its params and Ctrl+X with a Set containing a second target ID. The bindings overlap off Mac and can mutate different targets. Set contents do not appear in Object.entries, so the checker treats the params as identical and suppresses the conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enumerable property comparison ignores collection contents
- confidence: sure

## Held-tool shortcuts declared by tools are omitted from the sheet
- where: packages/routing/src/tools/describeShortcuts.ts:149 (describeShortcuts)
- scenario: A drawing tool binds held('Space') to the registered tool.offhand action with params { toolId: 'hand' } so the key engages the hand tool while drawing. Dispatch can route this tool binding, but the shortcut sheet sends tool.offhand directly to heldTools, which reads default bindings only, and discards the tool-authored shortcut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: special action branch skips overridden tool bindings
- confidence: sure

## Hotkey tie warnings apply yields in registry order instead of hold order
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:321 (findScopedConflicts)
- scenario: A Space-held tool is registered first and has a click binding with yields set. An O-held tool is registered second with the same click binding and no yields. Hold Space and then O. Dispatch puts the O-held tool first because it was held most recently, but the checker suppresses the tie because the Space tool is first in the registry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: static owner order used for a dynamic hotkey stack
- confidence: sure

## Conflict warnings can render a key that neither binding accepts
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:153 (addConflict)
- scenario: The first binding accepts Delete or Backspace and the second accepts only Backspace. The conflict is found in the Backspace bucket, but the warning prints keyDown(Delete|Backspace). Parsing that route as a binding matches the literal string Delete|Backspace, and the warning obscures that only Backspace is shared.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display value taken from the first binding instead of the overlap
- confidence: sure

## Files read

packages/routing/src/tools/defineTool.ts
packages/routing/src/tools/describeShortcuts.ts
packages/routing/src/tools/returnToModeDefault.ts
packages/routing/src/tools/routeTypes.ts
packages/routing/src/tools/routing/gestures.ts
packages/routing/src/tools/routing/index.ts
packages/routing/src/tools/routing/reflection/conflictKeys.ts
packages/routing/src/tools/routing/reflection/conflicts.ts
packages/routing/src/tools/routing/reflection/index.ts
packages/routing/src/tools/routing/reflection/registry.ts
packages/routing/src/tools/routing/reflection/shadows.ts
packages/routing/src/tools/routing/routeGrammar.ts
packages/routing/src/tools/toolGaps.ts
<!-- done: 19 findings, files read: 13 -->
