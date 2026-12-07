## Shared structured options can silently apply the wrong constraints to fields named like schema metadata
- where: packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)
- scenario: Two tools share an object option with a string field named `name`, one limited to 12 characters and the other to 50 → the compatibility check strips the entire field from both schemas, accepts them as equivalent, and the first tool's storage schema truncates a 30-character name written by the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presentation-key filtering also strips field names
- confidence: sure

## Shared structured options with different nested defaults are accepted as equivalent
- where: packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)
- scenario: Two tools share a list of enum values with identical choices but different item defaults → a stored choice removed by a schema update is repaired by the shared store to the first tool's item default, so the second tool receives that choice instead of its own fallback. The incompatible repair rules should be detected when making the shared schema.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison discards defaults used in nested repair
- confidence: sure

## The prefs-backed values adapter retains a store snapshot for every queried owner
- where: packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)
- scenario: An editor repeatedly opens documents with different dynamically named tools, changes prefs, and queries each tool's options → the long-lived adapter retains all prior owners and can pin an entire different prefs snapshot for each, even when the owner has since disappeared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded owner cache holding whole snapshots
- confidence: sure

## Clearing a last-operation option leaves the tool's stored choice in place
- where: packages/routing/src/tools/toolOptions.ts:209 (keepToolOptions)
- scenario: A tool's clearable enum is set to `superscript`. The user toggles it off in the last-operation panel → the replay sees the unset value, but the tool ignores the explicit clear and the next operation still uses `superscript`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a clear request is treated as an invalid value
- confidence: sure

## A clearable shared enum can inherit a default that prevents clearing it
- where: packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)
- scenario: Tool A defaults to `normal` and tool B allows clearing the same shared enum. Build the prefs schema with A first, pick a value in B, and clear it → the shared schema retains A's non-clearable default, so B receives `normal` if it is among B's choices. Reversing the tool order lets B read unset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enum widening merges choices but preserves the first leaf's absence policy
- confidence: sure

## Same-tick mode changes can leave the intermediate mode's tool active
- where: packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)
- scenario: In one event, switch from normal with `select` active to a mode defaulting to `brush`, then back to normal → the first notification sets the context to `brush`; the second compares the desired `select` to the last render's `select` and skips the restore. Normal is left with `brush`.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: function
- cause: mode subscription compares against a render snapshot
- confidence: sure

## Removing the mode registry leaves its default tool selected
- where: packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)
- scenario: A canvas starts on `select`, enters a mode that activates `brush`, then re-renders with its optional mode registry removed → `brush` stays active and the prior mode remains recorded, even though the canvas has left it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent registry bypasses restoring the prior tool
- confidence: sure

## An unsuccessful run can redirect writes from the existing last-operation panel
- where: packages/routing/src/tools/tuneToolOptions.ts:48 (tuneToolOptions)
- scenario: Tool A successfully runs a shared immediate action and opens the last-operation panel. Switch to B and invoke the same action, but this invocation commits no history entry → its form still records B before running, while the panel still belongs to A's successful operation. Adjusting the panel writes to B's options instead of A's.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: tool identity is recorded at form evaluation instead of being captured with the held operation
- confidence: sure

## A tool definition refresh loses the last-operation panel's owner
- where: packages/routing/src/tools/useToolOptionValues.ts:59 (useToolOptionTunings)
- scenario: Run a tool-owned immediate command that commits history under tool A, switch to B that shares the command, and refresh the tool definitions while A's command stays in the last-operation panel → tuning is recreated with no recorded reader. Editing the command then updates B's own option slot instead of A's.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/tuneToolOptions.ts, packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: held operation ownership lives in disposable tuning state
- confidence: sure

## A tool listed in both slots can lose focus eligibility
- where: packages/routing/src/tools/useTools.ts:157 (slotSources)
- scenario: Pass one tool with explicit `eligibility.focus: false` as both a registry tool and an ambient tool, then select it → the ambient copy overwrites the focus eligibility implied by registry membership. The active id says the tool is selected, but its bindings remain ambient and the routed tool is null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merging the ambient copy can overwrite a slot declaration
- confidence: sure

## Nested tool option groups appear on the form but supply no action params
- where: packages/routing/src/tools/toolOptions.ts:164 (optionKeys)
- scenario: Declare a `style` group with a `width` number defaulting to 4 and set `style.width` to 8 through prefs → the schema stores the value and the action form includes the control, but invoking the action with the tool active supplies neither `style.width` nor its default, and the panel's changes to it never reach tool storage.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: option traversal ignores the children of groups
- confidence: sure

## A shared encoded enum can lose its stored representation
- where: packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)
- scenario: A plain enum and an encoded dash-style enum share a slot. The plain enum is registered first and the encoded enum writes its dash lengths array → the shared store repairs the array to the plain enum's default string, which the encoded control cannot read as the chosen dash style.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merging choice labels and values ignores differing storage representations
- confidence: sure

## One canvas's wheel burst can suppress the first size step on another
- where: packages/routing/src/tools/toolOptionSteps.ts:115 (wheelSizeAction)
- scenario: Two canvases reuse the same brush definition and share their prefs-backed option adapter. Shift-scroll upward on A and then on B within 150 ms, with B's first delta smaller than 60 px → B inherits A's burst and does not take its first step.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/tuneToolOptions.ts
- size: function
- cause: wheel burst identity uses the shared store as the canvas identity
- confidence: sure

## A cyclic tool set overflows the stack while resolving its members
- where: packages/routing/src/tools/toolSet.ts:48 (toolIdsOf)
- scenario: A host builds nested tool sets from configuration with mutable member arrays and accidentally includes a parent set again in a child. Resolving the configured tools recurses until a RangeError, without identifying the offending set. Unstacked cycles also reach the walkers in `toolStacksOf` and `withoutTools`.
- evidence: read
- severity: low
- fix:
- size: design
- cause: recursive expansion has no cycle detection
- confidence: sure

## Files read
packages/routing/src/tools/toolOptionPrefs.ts
packages/routing/src/tools/toolOptionSteps.ts
packages/routing/src/tools/toolOptions.ts
packages/routing/src/tools/toolSet.ts
packages/routing/src/tools/toolShortcuts.ts
packages/routing/src/tools/toolsScope.tsx
packages/routing/src/tools/tuneToolOptions.ts
packages/routing/src/tools/types.ts
packages/routing/src/tools/useModeDefaultTool.ts
packages/routing/src/tools/useToolLifecycle.ts
packages/routing/src/tools/useToolOptionValues.ts
packages/routing/src/tools/useToolShortcuts.ts
packages/routing/src/tools/useTools.ts
<!-- done: 14 findings, files read: 13 -->
