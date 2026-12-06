## Variant actions can lose live shortcuts from the sheet
- where: packages/routing/src/tools/describeShortcuts.ts:154 (describeShortcuts)
- scenario: An immediate action has horizontal and vertical menu variants and binds F with no params, using the current or default axis in its invoker. F runs the action, but both rows filter it out because the binding supplies neither variant's params. The sheet should still show F under the action.
- evidence: read
- severity: medium
- size: function
- cause: variant-only projection has no row for unmatched bindings
- confidence: sure

## The shortcut sheet merges an explicit other group with ungrouped commands
- where: packages/routing/src/tools/describeShortcuts.ts:157 (describeShortcuts)
- scenario: Register a keyed action in the free-form group `other` and a second keyed action with no group. The sheet puts both in the trailing ungrouped section, losing the explicit grouping and its registration order.
- evidence: read
- severity: low
- size: function
- cause: a public group name doubles as the ungrouped sentinel
- confidence: sure

## Shadow warnings reverse the winner in a named view
- where: packages/routing/src/tools/routing/reflection/shadows.ts:24 (bothMatch)
- scenario: Bind Enter to an unscoped hotkey action and bind Enter with `views: ['minimap']` on the active tool. The audit says the tool fires only if the hotkey action declines. The dispatcher gives the tool first choice in the minimap because a named view ranks before the tier. Outside that view the tool binding is absent.
- evidence: read
- severity: medium
- size: line
- cause: view overlap is checked without view precedence
- confidence: sure

## Shadow checks miss overlapping named target forms
- where: packages/routing/src/tools/routing/reflection/shadows.ts:32 (targetsMeet)
- scenario: A hotkey click targets `kind:rect`, and the active tool's click targets `selected-body`. A click on a selected rectangle matches both, and the hotkey action wins. The checker misses it because the two target strings differ.
- evidence: read
- severity: medium
- size: function
- cause: target token equality stands in for semantic overlap
- confidence: sure

## Shadow checks treat the literal asterisk key as every key
- where: packages/routing/src/tools/routing/reflection/shadows.ts:51 (pressesMeet)
- scenario: A hotkey-tier key binding names `'*'` and an active tool binding names `'Enter'`, with the same modifier settings. The checker says the first shadows the second, even though the key matcher compares literal key names and Enter cannot fire the asterisk binding.
- evidence: read
- severity: low
- size: line
- cause: wildcard logic is applied to literal key arguments
- confidence: sure

## A tie on one binding hides a different binding's shadow
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:327 (findScopedConflicts)
- scenario: A Space-held tool and a hotkey action both bind Enter, giving a reported tie. The same owners also bind Escape, with the tool requiring Shift and the action accepting optional Shift. With the tool active, the hotkey action wins on Shift+Escape. The owner-level Enter tie skips the entire shadow comparison and hides the Escape overlap.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: design
- cause: shadow suppression is keyed by owners instead of binding pairs
- confidence: sure

## Only the first shadow between two owners is reported
- where: packages/routing/src/tools/routing/reflection/shadows.ts:12 (shadowOf)
- scenario: A hotkey action binds Enter and Escape and the active tool binds each to a separate command. Both keys are intercepted, but the check returns only the first overlapping route, so fixing Enter is the first time the Escape warning appears.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: function
- cause: first-match return truncates shadow results
- confidence: sure

## Scoped conflict checks give standalone actions a self channel they cannot match
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:236 (actionAsEntry)
- scenario: Register two standalone actions using Escape with `phase: 'initial'`. Their bare phases resolve to the self channel, and the dispatcher passes null for each action's owner, so neither matches. The scoped audit assigns each action its own channel via its id and reports a tie.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts, packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: diagnostic owner id doubles as runtime phase owner
- confidence: sure

## Held-tool ties are checked before applying the held modifier
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:319 (findScopedConflicts)
- scenario: Hold a Shift-triggered tool whose drag omits mods, alongside a hotkey action whose drag accepts optional Shift. Assembly makes the held tool's drag accept Shift too, leaving both tied on Shift+drag. The checker compares the unmodified declaration, misses the held-tier tie and can report the active-slot overlap as a shadow instead.
- evidence: read
- severity: medium
- size: function
- cause: held-tool conflict pass uses active-slot modifier specs
- confidence: sure

## Entry bindings lose their backing action's eligibility in the audit
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:280 (findScopedConflicts)
- scenario: A tool binds X twice to different actions eligible in mutually exclusive modes, with neither action declaring its own default binding. The dispatcher can offer only one binding at a time. The audit attaches rules only to the actions' own binding rows and reports a tool self-conflict.
- evidence: read
- severity: medium
- size: design
- cause: rule lookup is keyed to the binding owner instead of the backing action
- confidence: sure

## Three view pairs can be reported as one impossible three-way conflict
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:122 (findConflictsKeyed)
- scenario: Three ambient bindings for X name views [a,b], [b,c], and [a,c]. Each pair ties in one view, and no view has all three. Pairwise clique construction reports one three-owner conflict, leaving the individual overlaps indistinguishable.
- evidence: read
- severity: low
- size: design
- cause: pairwise overlap substitutes for a shared input state
- confidence: sure

## Mixed-item drops can tie despite disjoint MIME filters
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:100 (typesMeet)
- scenario: Two ambient drop actions accept PNG and JPEG respectively. Drop one file of each type together. Each binding accepts the event because it finds an accepted item in the batch, and equal specificity leaves registration order to decide. The audit searches for a single MIME satisfying both filters and reports nothing.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.rows.test.ts
- size: function
- cause: single-item overlap model for a batch matcher
- confidence: sure

## Empty phase arrays produce route strings the parser rejects
- where: packages/routing/src/tools/routing/reflection/registry.ts:183 (phaseAtomsForSpec)
- scenario: A binding builder emits `phase: []` when no phase filters were selected. The matcher accepts every engagement state, but `routesForSpec` prints `[] click`, which `parseRoute` rejects as an empty phase list. The display should use the unrestricted phase form.
- evidence: read
- severity: low
- size: line
- cause: empty phase arrays bypass unrestricted-phase normalization
- confidence: sure

## Shortcut rows omit valid keys after the first key in an alternatives list
- where: packages/routing/src/tools/describeShortcuts.ts:155 (describeShortcuts)
- scenario: A command binds `key: ['Delete', 'Backspace']` so either key runs it. The sheet shows only Delete because its chip helper projects the first key of each spec. The row promises every bound shortcut and should expose both keys.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/actionShortcuts.ts
- size: function
- cause: single-chip projection reused to enumerate reachable keys
- confidence: sure

## Tool-local activation and offhand shortcuts disappear from the sheet
- where: packages/routing/src/tools/describeShortcuts.ts:148 (describeShortcuts)
- scenario: A tool locally binds B to `tool.activate` with `params.toolId: 'brush'`, so B selects the brush only while that tool is active. The binding is indexed in `toolBound`, but the activation path skips that index and only reads the registered action's bindings. The offhand path similarly ignores a tool-local `keyHeld` binding targeting `tool.offhand`.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/toolShortcuts.ts
- size: function
- cause: special action projections bypass merged bindings
- confidence: sure

## Physical-key conflicts miss the shifted character typed on that key
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:74 (argKeysOf)
- scenario: On a US layout, bind Shift+1 by physical `code: 'Digit1'` with `key: '1'`, and bind Shift+! by key alone. Shift+1 has code Digit1 and key !, so both match at equal specificity. Reflection indexes the code under Digit1 and its unshifted digit 1, never under !, and misses the tie.
- evidence: read
- severity: medium
- size: design
- cause: physical codes are mapped to one unshifted character
- confidence: sure

## Platform-copy detection treats different opaque parameter objects as equal
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: Two bindings on one action use Ctrl+Z and Mod+Z and pass different Date values as a parameter. Off Mac they overlap and run with different dates, but the comparator sees two Date objects with zero enumerable keys and drops the warning as an equivalent platform copy.
- evidence: read
- severity: low
- size: function
- cause: own enumerable keys are treated as the full value of every object
- confidence: sure

## Recursive parameter objects can crash conflict reflection
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: Pass two bindings for the same action to `findConflicts`, one using Mod+Z and one Ctrl+Z, with separate params records that reference themselves. Object values are permitted in params. When the checker compares the platform copies it recurses until a RangeError instead of returning diagnostics.
- evidence: read
- severity: low
- size: function
- cause: recursive equality has no cycle detection
- confidence: sure

## Capability gating is ignored for contribution conflicts
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:84 (findConflictsKeyed)
- scenario: Two ambient contributions bind the same key, one requiring capability A and the other capability B. The host supplies modes allowing only A or only B. Assembly never offers both, but audit rows for both entries use ALWAYS and the detector warns about an unreachable tie.
- evidence: read
- severity: medium
- size: function
- cause: contribution capability tags are omitted from conflict eligibility
- confidence: sure

## Rebinding a modifier role can introduce an undetected conflict
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:268 (findScopedConflicts)
- scenario: Two ambient drag bindings require Alt and Shift respectively. The first accepts optional Shift. The second accepts optional Ctrl for an action role rebound to Alt. Dispatch widens the second binding to accept Alt, so both bindings tie on Alt+Shift+drag. The audit reads the original specs and misses the tie.
- evidence: read
- severity: medium
- size: function
- cause: audit projects pre-role specs while dispatch matches withRoleMods output
- confidence: sure

## Conflict text can describe a press that never reaches both bindings
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:146 (addConflict)
- scenario: Put `key: ['Delete', 'Backspace']` on one ambient binding and `key: 'Backspace'` on another. The bucket correctly finds the overlap on Backspace, but the warning prints the first binding's combined `Delete|Backspace` arg and says both declared that same tuple. The diagnosis should name the shared Backspace press.
- evidence: read
- severity: medium
- size: function
- cause: the overlap witness is discarded in favor of the first declaration
- confidence: sure

## Accepted tool ids can be impossible to name as phase channels
- where: packages/routing/src/tools/defineTool.ts:14 (validateId)
- scenario: Define a tool with id `editor:brush` and reference its engagement in a route. The id passes validation, but `[editor:brush:engaged] click` fails because the phase parser rejects multiple colons in an atom. This contradicts the validator's promise that accepted ids are usable as channel ids.
- evidence: read
- severity: low
- size: line
- cause: validation overlooks the phase channel separator
- confidence: sure

## Five-finger gestures reflect as unparseable routes
- where: packages/routing/src/tools/routing/reflection/registry.ts:204 (routeArgsForSpec)
- scenario: Bind a five-finger multitouch gesture. The spec accepts a number and the pointer recognizer can emit a five-touch input, but its reflected `multiTouch(5)` route is rejected because the grammar permits only two, three, or four.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/gestures.ts, packages/gestures/src/grammar/routeGrammar.ts
- size: function
- cause: gesture specs and route descriptors support different finger counts
- confidence: sure

## Reflection drops the literal keypad multiply key
- where: packages/routing/src/tools/routing/reflection/registry.ts:128 (routesForSpec)
- scenario: Reflect a key binding whose event key is `'*'`, as on keypad multiply. The route formatter treats the key as an omitted wildcard argument and emits bare `keyDown`. Converting that route to a spec throws because a key gesture needs a concrete key.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts, packages/gestures/src/grammar/routeToSpec.ts
- size: function
- cause: the wildcard sentinel collides with a literal key value
- confidence: sure

## Conflicts are reported between claimed entries that cannot hear the same press
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:313 (findScopedConflicts)
- scenario: Two layers each declare `claimed: true` and a plain drag for their own affordance. Both are passed as ambient contributions. The checker reports a tie, but dispatch admits a claimed contribution only for hits owned by that contribution, and a hit has one owner.
- evidence: read
- severity: medium
- size: function
- cause: claimed entries are modeled as always-on ambient entries
- confidence: sure

## A contribution registered in both slots gets duplicate shadow warnings
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:331 (findScopedConflicts)
- scenario: A focus-eligible contribution is also always on, so the real assembly passes the same entry in registry and ambient. A hotkey action shadows its Enter binding. The audit emits two identical warnings for that binding pair even though the runtime assigns the entry one tier per input.
- evidence: read
- severity: low
- size: function
- cause: the shadow pass concatenates overlapping scope lists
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

<!-- done: 26 findings, files read: 13 -->
