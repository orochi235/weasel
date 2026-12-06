## The shortcut sheet drops keys that invoke a variant-bearing action with other params
- where: packages/routing/src/tools/describeShortcuts.ts:154 (describeShortcuts)
- scenario: An immediate action declares a preset variant `{ size: 24 }` and also binds a key with `{ size: 48 }` → the dispatcher can run the latter binding, but the shortcut sheet has no row for it because it tests keys only against the preset. The sheet should include the live key under the action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant entries exhaust the shortcut lookup
- confidence: sure

## Empty phase arrays render as invalid routes
- where: packages/routing/src/tools/routing/reflection/registry.ts:183 (phaseAtomsForSpec)
- scenario: Reflect a click spec with `phase: []` → `routesForSpec` emits `[] click`, which `parseRoute` rejects. The matcher accepts the empty array as unrestricted, so it should render the same phase as an omitted spec.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty union passed through to formatter
- confidence: sure

## MIME conflict detection misses mixed drops and pastes
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:100 (typesMeet)
- scenario: Two equally ranked drop bindings accept `image/*` and `application/pdf` respectively. Dropping a PNG and a PDF together matches both, but conflict detection discards the pair because no single MIME matches both globs. The same issue applies to paste, and an unknown MIME accepted by both also defeats the check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-item overlap assumed for multi-item input
- confidence: sure

## Comparing cyclic binding params can overflow the stack
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: Declare two copies of one command shortcut with `mod` and explicit `ctrl`, and pass separately allocated, self-referencing model objects as params. Conflict detection recursively compares the two cycles during platform folding and throws instead of returning diagnostics.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive comparison lacks cycle detection
- confidence: sure

## Platform-copy detection treats distinct dates and other opaque params as equal
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: A calendar tool binds the same key through `mod` and explicit `ctrl` to jump to two different Date objects. Off Mac the bindings tie and registration order chooses a date, but the conflict checker considers both dates equal because they have no enumerable fields and suppresses the conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opaque values compared as plain records
- confidence: sure

## Hotkey shadow warnings reverse precedence for a view-scoped lower binding
- where: packages/routing/src/tools/routing/reflection/shadows.ts:38 (viewsMeet)
- scenario: A hotkey action listens to Enter in all views and the active tool binds Enter only in the preview view. The shadow warning says the tool only fires when the action declines, but the dispatcher puts the view-scoped tool first wherever it can fire.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view overlap checked without view priority
- confidence: sure

## Hotkey shadow detection misses overlapping named targets
- where: packages/routing/src/tools/routing/reflection/shadows.ts:32 (targetsMeet)
- scenario: A hotkey-tier click action targets `selected-body` and an active tool click targets `kind:rect`. Both match a selected rectangle, and the hotkey wins, but the shadow detector treats different target strings as disjoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target overlap reduced to token equality
- confidence: sure

## A literal asterisk key falsely shadows unrelated shortcuts
- where: packages/routing/src/tools/routing/reflection/shadows.ts:53 (pressesMeet)
- scenario: A hotkey action binds `key: '*'` and an active tool binds `key: 'r'` with the same modifier requirements. Reflection reports a shadow even though the keyboard matcher treats the asterisk as a literal key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wildcard handling shared with directional gestures
- confidence: sure

## The checker assigns a self channel to ownerless action bindings
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:236 (actionAsEntry)
- scenario: Two ambient actions bind the same key with `phase: 'initial'`. The checker reports a tie using the action IDs as channels, while the dispatcher gives action-owned default bindings no self channel, so neither can match that phase.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/registry.ts, packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: design
- cause: reporting identity reused as phase owner
- confidence: sure

## Held-tool conflicts ignore the modifier held to engage the tool
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:319 (findScopedConflicts)
- scenario: A Shift-held tool binds a Ctrl drag and a Space-held tool binds a Shift drag with Ctrl optional. Hold Space, then Shift, then add Ctrl and drag. Both match at equal specificity because dispatch makes Shift optional on the Shift-held tool. Reflection reads that tool's authored binding as forbidding Shift and misses the tie.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hotkey pass uses authored modifiers
- confidence: sure

## Rebinding a modifier role can introduce an undetected tie
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:268 (findScopedConflicts)
- scenario: An ambient drag requires Ctrl, permits Alt for an action role, and rebinds that role to Shift. Another ambient drag on the same target requires Shift and permits Ctrl. Ctrl+Shift drag matches both at equal rank after dispatch widens the first spec to permit Shift. Reflection uses the authored spec, where the first binding forbids Shift, and misses the tie.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dispatch-only role projection
- confidence: sure

## One held-tool tie hides a shadow on a different gesture
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:327 (findScopedConflicts)
- scenario: A hotkey action and a Space-held tool both bind R, and they also bind a click with different target specificity. The R tie suppresses every shadow report for the owner pair. While that tool is active and Space is up, the hotkey click can still take the tool's click, which should have its own diagnostic.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: shadow deduplication keyed by owner pair
- confidence: sure

## Different keys of a single shortcut spec disappear from the sheet
- where: packages/routing/src/tools/describeShortcuts.ts:155 (describeShortcuts)
- scenario: Bind a command with `key: ['Delete', 'Backspace']`. Both keys invoke it, but the sheet shows only Delete because the chip helper retains the first spelling even when the keys are distinct.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/actionShortcuts.ts
- size: function
- cause: all alternatives treated as spellings of one keycap
- confidence: sure

## Tool IDs containing phase delimiters pass validation
- where: packages/routing/src/tools/defineTool.ts:14 (validateId)
- scenario: Define a tool named `editor:select` and reflect a phase atom referring explicitly to that tool. Runtime matches the ID, but the emitted `[editor:select:engaged]` route fails to parse because the grammar permits one colon per phase atom.
- evidence: read
- severity: low
- fix:
- size: line
- cause: internal grammar delimiters are unchecked
- confidence: sure

## Physical punctuation keys can collide without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:74 (argKeysOf)
- scenario: Bind one ambient command to `{ key: 'x', code: 'Comma' }` and another to `{ key: ',' }` with the same modifiers. Pressing the comma key on a US layout matches both at equal rank, but the checker places them in disjoint buckets because only physical letters and digits get typed aliases.
- evidence: read
- severity: low
- fix:
- size: function
- cause: code aliases omit punctuation
- confidence: sure

## Tool bindings bypass their backing actions' eligibility in conflict checks
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:87 (findConflictsKeyed)
- scenario: An active tool binds Escape to two actions, one eligible only in drawing mode and one eligible only in review mode. Even with those actions and modes supplied, reflection reports a self-collision because it assigns a rule to the tool as a whole. The dispatcher filters each candidate using the named action's own rule, so the candidates never compete.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility indexed by contribution rather than bound action
- confidence: sure

## Held-tool yield suppression assumes registration order decides the winner
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:121 (findConflictsKeyed)
- scenario: Register a Space-held tool with a yielding click before an X-held tool with a non-yielding click on the same target. Hold Space, then X, then click. The newer hold puts the X tool first and it takes the click, but reflection suppresses the tie because the registered-first tool yields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed declaration order used for a stack-ordered tier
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

<!-- done: 17 findings, files read: 13 -->
