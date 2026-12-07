## Shared composite options can silently accept incompatible field schemas
- where: packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)
- scenario: Two tools share an object option with a child field named `name`. The first field allows 10 characters and the second allows 50. Comparing the schemas strips the `name` entry from both `children` maps, so the first schema wins and the prefs store truncates the second tool's longer input. The incompatible declarations should be rejected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presentation keys filtered inside field maps
- confidence: sure

## Prefs option reads retain an unbounded cache of owners and store snapshots
- where: packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)
- scenario: A long-lived host mounts tools with successive plugin-generated ids and reads each owner's options. The adapter keeps a strong entry for each id after the tool is removed, including the entire store snapshot from that owner's last read. A lookup for a missing owner also adds a permanent entry. Retiring tools or probing absent owners should allow stale data to be reclaimed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded owner cache with strong snapshot references
- confidence: sure

## Nested tool options appear in prefs but never reach their actions
- where: packages/routing/src/tools/toolOptions.ts:164 (optionKeys)
- scenario: A brush puts a size leaf inside a `tip` group. The prefs schema and the last-operation form expose `tip.size`, but `toolOptionParams` emits no `tip` params and `keepToolOptions` skips edits to that group. The declared setting should reach the brush action as `tip.size` and be written back when adjusted.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionPrefs.ts
- size: function
- cause: option iteration stops at top-level children
- confidence: sure

## Declared and live shortcut lists disagree for repeated aliases
- where: packages/routing/src/tools/toolShortcuts.ts:36 (declaredToolShortcuts)
- scenario: A tool defines `key: ['v', 'v']` when adding a configurable alias that matches its default. Its shortcut list outside an actions scope contains two identical chips. Inside the scope, the same bindings are deduplicated by `bindingShortcuts` and yield one chip. Both paths should show the same shortcut list before overrides.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback projection omits deduplication
- confidence: sure

## A later action attempt can redirect an older last-operation edit to the wrong tool
- where: packages/routing/src/tools/tuneToolOptions.ts:49 (tuneToolOptions)
- scenario: Tool A runs a shared immediate action that creates a history entry and leaves its operation panel open. Switch to tool B, then run the action again with no applicable target so it creates no history entry. The immediate panel for A stays open, but the second run has already evaluated the form and changed `readBy` to B. Adjusting A's original operation then writes its settings into B's option store. Writeback should be bound to the operation that actually owns the panel.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx, packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: writeback owner tracked by form reads per action id
- confidence: sure

## Removing the mode registry leaves its temporary default tool active
- where: packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)
- scenario: Start on Select, enter a mode that activates Anchors, then remove the optional `modes` prop while keeping the canvas mounted. The effect stops following modes and keeps Anchors active. Leaving the mode by removing its registry should restore Select just as an ordinary mode exit does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing registry treated as a no-op instead of mode exit
- confidence: sure

## Entering and leaving a mode before React commits strands its default tool
- where: packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)
- scenario: With Select active, push a mode that defaults to Anchors and release it synchronously in the same event. The subscription sets the active slot to Anchors on entry. On exit it wants Select but compares against the last committed React value, which is still Select, so it skips restoration. The final active slot should be Select.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription compares against a stale render snapshot
- confidence: sure

## Reordering a tool registry preserves its previous registration order
- where: packages/routing/src/tools/useTools.ts:110 (sameRecord)
- scenario: A host passes two existing tool objects in a new registry whose insertion order reverses them, such as rebuilding the tool registry for a changed palette order. `sameRecord` ignores the order, so `useTools` keeps exposing the old order and contribution assembly still sees the old registration priority. The reordered declaration should reach consumers and routing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: order-insensitive equality for an ordered input
- confidence: sure

## Last-operation edits cannot clear a clearable tool option
- where: packages/routing/src/tools/toolOptions.ts:208 (keepToolOptions)
- scenario: A brush has a clearable number with default `undefined` and a saved value of 12. Clearing it in the last-operation panel supplies an own property with value `undefined`. Replay receives the cleared setting, but `keepToolOptions` treats the clear as an unreadable value and leaves 12 in the option store, so the next stroke still uses 12. The explicit clear should be written back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit unset conflated with rejected input
- confidence: sure

## Host defaults for shared groups are silently dropped
- where: packages/routing/src/tools/toolOptionPrefs.ts:166 (toolOptionsPrefs)
- scenario: A tool shares a `tip` prefs group containing a `size` leaf with default 5. A host supplies `shared: { tip: { size: 12 } }`. The shared prefs still default to 5 and no error is raised. A supplied default should take effect where supported or be rejected with a diagnostic.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared group override bypasses validation and application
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

<!-- done: 10 findings, files read: 13 -->
