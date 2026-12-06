## A command shortcut disappears when its params match none of the action's variants
- where: packages/routing/src/tools/describeShortcuts.ts:154 (describeShortcuts)
- scenario: Give an immediate Zoom action named In and Out variants and bind Z with no params to run its default behavior. The dispatcher can run the default on Z, but the sheet tests Z only against In and Out and drops it. It should list Z on a base Zoom row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: palette variants treated as an exhaustive list of binding outcomes
- confidence: sure

## Held shortcuts for ongoing action variants lose their variant labels
- where: packages/routing/src/tools/describeShortcuts.ts:100 (entriesOf)
- scenario: Bind held Z and X to one ongoing Preview action with different params for its two named variants. The sheet combines Z and X into one Preview row, leaving the user unable to tell which key holds which preview. It should use the variant labels and params as it does for immediate actions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shortcut entries reuse the immediate-only palette entry expansion
- confidence: sure

## A tool ID accepted by defineTool can break explicit phase routes
- where: packages/routing/src/tools/defineTool.ts:14 (validateId)
- scenario: Register a tool as `editor:pen` and build a phase route that names that channel. Reflection formats it as `[editor:pen:engaged]`, which parseRoute rejects for having multiple colons. The ID validator promises route-compatible channel IDs and should account for the phase delimiters.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation checks reserved prefixes and keywords but misses channel delimiters
- confidence: sure

## Disjoint MIME filters can still compete on one drop or paste
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:100 (typesMeet)
- scenario: Register an image/png drop handler and an image/jpeg drop handler at equal rank. Dropping one PNG and one JPEG together satisfies both handlers because each tests any item in the same event. The checker reports no conflict because it looks for a single MIME accepted by both. The same issue applies to an event containing an unknown-MIME item, which the matcher accepts for either filter.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/conflicts.rows.test.ts
- size: function
- cause: single-item MIME intersection used for a batch event
- confidence: sure

## Ambient action bindings with self phases produce unreachable conflicts
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:237 (actionAsEntry)
- scenario: Two ambient actions both bind Escape with phase initial. Dispatch assembles their default bindings with ownerId null, so neither self-phase atom can match. Reflection uses the action IDs as phase owners and reports a conflict.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/registry.ts, packages/routing/src/tools/routing/reflection/conflictKeys.ts
- size: design
- cause: display owner identity substituted for dispatcher phase ownership
- confidence: sure

## Conflict detection can throw on cyclic binding params
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: Bind Mod+wheel and Ctrl+wheel to the same action with distinct params objects, each containing a reference to itself, such as through an application model. On the platform where these bindings tie, the same-outcome check recurses through the two cycles until the stack overflows. Conflict reporting should finish for these opaque action params.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive parameter comparison has no visited-pair guard
- confidence: sure

## Distinct built-in object params can suppress a real conflict
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:31 (sameParams)
- scenario: One tool binds Mod+K and Ctrl+K to the same action, but each passes a different Date value for a timeline position. Off Apple the specs tie and only the first position is used. The checker sees two Date objects with zero enumerable keys, considers the outcomes equal, and suppresses the warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enumerable fields treated as complete value equality for arbitrary objects
- confidence: sure

## Conflict groups can name three bindings that never share a view
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:124 (findConflictsKeyed)
- scenario: Bind three actions to the same key with views [a,b], [b,c], and [a,c]. Each view gives a different competing pair, but the checker emits one conflict naming all three. No routed view can reach all three and the pair-specific conflicts are lost.
- evidence: read
- severity: low
- fix:
- size: design
- cause: pairwise overlap assumed to imply a shared dispatch context
- confidence: sure

## Conflict checking reports a held-tool tie on a modifier state the tool rejects
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:320 (findScopedConflicts)
- scenario: A tool held with Shift binds bare Enter and an ungated hotkey action also binds bare Enter. While held, routing makes Shift optional on the tool's spec but leaves the action strict, so Shift+Enter reaches only the tool. Reflection reports a held-tier tie based on the unmodified Enter state. When the tool is active without the hold, the hotkey action instead outranks it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: offhand bindings compared before held-modifier adaptation
- confidence: sure

## Tool-bound action rules are ignored when deciding contextual ties
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:117 (findConflictsKeyed)
- scenario: An active tool binds Escape to two independently registered actions with mutually exclusive mode rules. Dispatch filters using each binding's target action rule. Reflection gives both rows the tool owner's always-eligible rule and reports an order-dependent tie that cannot occur.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: eligibility and contextual rank associated with the binding owner instead of the target action
- confidence: sure

## Conflict checking misses shadows introduced by a modifier-role rebind
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:102 (findConflictsKeyed)
- scenario: A hotkey-tier drag with optional Shift has its Shift role rebound to Alt. The dispatcher widens its spec to accept Alt+drag, which now outranks the active tool's Alt-required drag. The checker still reads the hotkey spec as forbidding Alt and misses this shadow.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: function
- cause: conflict checker skips dispatcher role normalization
- confidence: sure

## Cross-tier shadow warnings reverse the winner for view-scoped bindings
- where: packages/routing/src/tools/routing/reflection/shadows.ts:38 (viewsMeet)
- scenario: A global hotkey-tier Enter action and an active tool's Enter binding scoped to the detail view both match there. The dispatcher prefers the view-scoped tool before comparing tiers, yet the report says the hotkey action wins and the tool fires only when it declines. A binding with views [] also passes this overlap test against an unscoped one despite being live nowhere.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: views tested for mere overlap without applying view precedence
- confidence: sure

## A hotkey binding for the asterisk key warns that it shadows other keys
- where: packages/routing/src/tools/routing/reflection/shadows.ts:51 (pressesMeet)
- scenario: Bind the hotkey-tier action to the literal key '*' and the active tool to Enter. The checker warns that Enter is shadowed because it treats either '*' argument as a wildcard. Keyboard matching compares the literal key. The wildcard treatment only belongs to gesture arguments that support it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wildcard semantics applied to every gesture argument
- confidence: sure

## A hotkey action and tool can overlap on different target forms
- where: packages/routing/src/tools/routing/reflection/shadows.ts:32 (targetsMeet)
- scenario: A hotkey click targets kind:rect and a tool click targets selected-body. Clicking a selected rectangle satisfies both, and the hotkey tier wins if the bindings are equally view-scoped. The checker compares the two target strings for equality and misses the shadow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target equality substituted for overlap across independent target constraints
- confidence: sure

## One held-tool tie can hide an unrelated hotkey shadow
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:327 (findScopedConflicts)
- scenario: A holdable tool and an ungated hotkey action both bind Enter at equal rank. They also bind wheel, with the tool binding wheel-up and the action accepting either direction. The Enter tie causes the entire owner pair to be skipped for shadow detection, even though the active tool's wheel-up binding loses to the hotkey action. Suppression should apply to the already reported binding pair.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/routing/reflection/shadows.ts
- size: design
- cause: shadow deduplication keyed by owner pair instead of binding pair
- confidence: sure

## An empty phase filter generates an invalid route string
- where: packages/routing/src/tools/routing/reflection/registry.ts:183 (phaseAtomsForSpec)
- scenario: Reflect a click spec with phase []. The matcher treats the empty list as unrestricted, but routesForSpec emits [] click and parseRoute rejects the empty phase bracket. The route should use the unrestricted phase form.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty phase union passed directly to the formatter
- confidence: sure

## Conflict text changes named channel phase constraints into self phases
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:346 (formatConflict)
- scenario: Two bindings compete in [pen:engaged] on Enter. The warning prints [engaged], which parses as each binding's own channel and points authors to the wrong condition. A binding gated on some channel being engaged via [*:engaged] is mislabeled in the same way.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/registry.ts
- size: design
- cause: full phase atoms collapsed before generating the diagnostic
- confidence: sure

## A duplicate across both platforms can disappear during platform folding
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:204 (foldPlatformCopies)
- scenario: Bind bare K and Mod-optional K to the same action and params on one tool. They compete on bare K on both platforms, which the checker promises to flag. The fold treats one spec as platform-dependent and removes it before the code can record that the overlap occurs on both platforms.
- evidence: read
- severity: low
- fix:
- size: function
- cause: platform-dependent accepted states confused with a platform-dependent tie
- confidence: sure

## A physical punctuation key and the character it types can tie without a warning
- where: packages/routing/src/tools/routing/reflection/conflictKeys.ts:74 (argKeysOf)
- scenario: Bind Shift plus physical BracketRight with a separate key alias, and bind Shift plus literal '}' to another action. A US Shift+BracketRight produces code BracketRight and key '}', so both bindings match at equal rank. The matcher accepts either the code or the key, but reflection only maps codes to their letters or digits and finds no shared bucket.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlap model omits the printable characters of non-alphanumeric physical codes
- confidence: sure

## A yielding held tool can hide a tie won by a more recently held tool
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:122 (findConflictsKeyed)
- scenario: Register Space-held tool A before H-held tool B and give both the same drag binding, with only A marked yields. Hold Space and then H. Assembly puts B first because its hold is newer, so B wins and A cannot yield ahead of it. Reflection always reads A first and suppresses the held-tool tie.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed registration order assumed for a tier ordered by hold recency
- confidence: sure

## Tools in mutually exclusive capability sets are reported as competing
- where: packages/routing/src/tools/routing/reflection/conflicts.ts:319 (findScopedConflicts)
- scenario: Provide two modes, one allowing only a drawing capability and another allowing only a navigation capability. Give tools with those respective capabilities the same drag binding and different offhand triggers. The mode gate in assembly prevents both tools from being live together, but the held group reports a tie because it never checks their capabilities against scopes.modes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: contribution capability gates omitted from reachability
- confidence: sure

## Only the first shadow between two owners is reported
- where: packages/routing/src/tools/routing/reflection/shadows.ts:12 (shadowOf)
- scenario: A hotkey action and an active tool each bind Enter and Escape. The hotkey action wins both keys, but the diagnostic describes only the first overlap, leaving the second shadow undisclosed even after the report is read.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: function
- cause: first match returned instead of all distinct binding overlaps
- confidence: sure

## Reflection renders a literal asterisk key as an argumentless route
- where: packages/routing/src/tools/routing/reflection/registry.ts:126 (routesForSpec)
- scenario: Reflect a key binding whose key is '*'. The formatter elides '*' because it equals the grammar default, so the inspector displays keyDown with no key. The route-to-spec parser treats that default as an absent key and cannot reconstruct the binding.
- evidence: read
- severity: low
- fix: packages/gestures/src/grammar/routeGrammar.ts, packages/gestures/src/grammar/routeToSpec.ts
- size: design
- cause: literal keyboard asterisk shares the grammar's omission sentinel
- confidence: sure

## An action group named other absorbs ungrouped shortcuts
- where: packages/routing/src/tools/describeShortcuts.ts:157 (describeShortcuts)
- scenario: Register an action with the free-form group 'other', an action in 'navigation', and an ungrouped action, all with keys. The named group and the ungrouped commands become one group, and the named group loses its registration order when that shared bucket is moved to the end.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the ungrouped bucket uses a valid action group ID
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

<!-- done: 24 findings, files read: 13 -->
