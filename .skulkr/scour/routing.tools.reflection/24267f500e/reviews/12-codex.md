## A view-scoped hotkey action can shadow a tool only while it is held
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:312 (findScopedConflicts)
- scenario: A Shift-held tool declares a click with no modifiers and no view restriction. A hotkey action declares Shift+click in detail. Holding Shift admits it on the tool's click, and preferViewScoped puts the action first in detail. The tie pass splits them by view, and the shadow pass compares the unheld click, which refuses Shift, so neither pass reports the overlap.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: shadow pass compares only unheld forms
- confidence: sure

## An unbound offhand-only contribution still reports collisions with hotkey actions
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:142 (reachable)
- scenario: Register a contribution with offhand: 'space' and no focus, always, or claimed eligibility. Give it a click that a hotkey action also binds, then unbind its generated tool.offhand binding. heldForms correctly drops the contribution, but it remains in registry and reachable accepts the click. Reflection warns about a shadow even though liveScope has no tier for the contribution.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: function
- cause: registry membership alone implies lower-tier reachability
- confidence: sure

## Two tools held by the same Space key report a drag tie
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:300 (findScopedConflicts)
- scenario: Give two tools hotkey: 'space' and otherwise identical drag specs for different actions. The generated tool.offhand bindings compete on Space, and the dispatcher starts one hold. There is no second Space press while the first hold is down. Reflection correctly warns about the competing Space bindings but also reports the two tools' drag bindings as live together.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: design
- cause: simultaneous holds inferred without checking trigger identity
- confidence: sure

## A numpad navigation key can hit a conflict the detector misses
- where: packages/routing/src/tools/routing/reflection/presses.ts:77 (candidatesOf)
- scenario: Bind one action with key: '1', code: 'Numpad1' and another with key: 'End', in the same tier. With Num Lock off, the physical Numpad1 key emits key: 'End' and code: 'Numpad1', matching both bindings at equal rank. The modeled Numpad1 emits '1' or the unnamed sentinel, and the End binding generates no Numpad1 event, so their press buckets never meet.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/codeKeys.ts
- size: function
- cause: numpad navigation outputs absent from candidate enumeration
- confidence: sure

## Platform-copy suppression can hide a collision between different invocation options
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:65 (sameOutcome)
- scenario: Bind one tool's drag action with mod: true and with ctrl: true, using equal params but different opts.behaviors or dragThresholdPx. Off Mac both take Ctrl+drag at equal rank and declaration order chooses which options the action sees. sameOutcome treats them as equivalent, suppressing the one-platform report. The runtime walk explicitly distinguishes those invocation options.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/registry.ts, packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: outcome equality ignores invocation options
- confidence: sure

## Tool option action highlights keep their unplaced condition paths
- where: packages/routing/src/tools/placedOptions.ts:70 (withConditions)
- scenario: A brush opts into a prefs action with activeIf: { path: 'enabled' }, beside an enabled option. Mount its options at tools as documented. showIf and enableIf are remapped, but activeIf still reads enabled at the host root and the control fails to highlight when tools.brush.enabled is true.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/placedOptions.ts
- size: line
- cause: missing activeIf condition field
- confidence: sure

## A shared alias can point at an unrelated host setting
- where: packages/routing/src/tools/placedOptions.ts:39 (placedParts)
- scenario: Share a brush's alias row while keeping its target size as a private brush option. The shared placement cannot supply a common target, so the alias keeps of: 'size'. Mounted under tools, it resolves a host root size setting if one exists, and edits that setting instead of the brush option. For one sharing tool there is a unique target, while multiple distinct private targets require handling an ambiguous alias.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionPrefs.ts
- size: design
- cause: unresolved local alias becomes a host-root reference
- confidence: sure

## Scalar defaults bypass validation for encoded fields in the lifted object
- where: packages/routing/src/tools/takesUnrepaired.ts:43 (fieldsAsWritten)
- scenario: Use a shared object option whose fromScalar lifts a legacy dash string into { dash: value }, with dash an encoded enum as in toolOptionPrefs.test.ts. Give the host a default of 'doted'. repairPrefValue lifts it but preserves the scalar because the encoded enum passes through stored data. fieldsAsWritten skips the scalar entirely, so this invalid default passes even though { dash: 'doted' } is rejected.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/takesUnrepaired.ts
- size: function
- cause: encoding checks skip the lifted representation
- confidence: sure

## Opening the shortcut sheet can evaluate a pointer-only params thunk
- where: packages/routing/src/tools/describeShortcuts.ts:107 (rowsOf)
- scenario: Give an action variants, a leftward keyboard binding, and a drag binding with the pointer-dependent params thunk demonstrated in actionShortcuts.test.ts. rowsOf asks boundVariant for the drag before filtering for the requested key kind, so a thunk that requires the pointer state throws while rendering the sheet. The same premature params read occurs in heldToolBindings for bindings whose kind is not keyHeld.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/describeShortcuts.ts
- size: function
- cause: shortcut eligibility checked after evaluating params
- confidence: sure

## Pairwise phase overlaps are reported as a simultaneous three-way tie
- where: packages/routing/src/tools/routing/reflection/conflictTies.ts:103 (findConflictsKeyed)
- scenario: Give three equally ranked click bindings phases of x:engaged OR y:engaged, x:initial, and y:initial respectively. With actions that can engage x and y, each pair can collide, but no engagement state reaches all three. The maximal clique contains all three, so the only report claims three owners tie on the same click.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: design
- cause: pairwise phase compatibility substituted for joint satisfiability
- confidence: sure

## Tool-option placement rewrites custom renderer data as schema nodes
- where: packages/routing/src/tools/placedOptions.ts:46 (placedParts)
- scenario: Register a custom pref kind whose renderer takes a variants array of selectable swatches. Give that pref to a tool and mount it through toolOptionsPrefs. Placement runs mapped on variants and replaces the array with a plain record of numbered entries. A renderer using variants.map then throws, even though the same pref works outside tool options. The prefs kernel's group-condition walker limits recursion to fields the node's kind defines as schema.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/placedOptions.ts
- size: function
- cause: recursion follows field names without checking node kind
- confidence: sure

## Files read

packages/routing/src/tools/defineTool.ts
packages/routing/src/tools/describeShortcuts.ts
packages/routing/src/tools/optionPaths.ts
packages/routing/src/tools/placedOptions.ts
packages/routing/src/tools/returnToModeDefault.ts
packages/routing/src/tools/routeTypes.ts
packages/routing/src/tools/routing/gestures.ts
packages/routing/src/tools/routing/index.ts
packages/routing/src/tools/routing/reflection/conflictKeys.ts
packages/routing/src/tools/routing/reflection/conflictTies.ts
packages/routing/src/tools/routing/reflection/conflicts.ts
packages/routing/src/tools/routing/reflection/index.ts
packages/routing/src/tools/routing/reflection/presses.ts
packages/routing/src/tools/routing/reflection/registry.ts
packages/routing/src/tools/routing/reflection/shadows.ts
packages/routing/src/tools/routing/routeGrammar.ts
packages/routing/src/tools/takesUnrepaired.ts
packages/routing/src/tools/toolGaps.ts

<!-- done: 11 findings, files read: 18 -->
