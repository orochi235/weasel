## A default override for a nested tool option is silently discarded
- where: packages/routing/src/tools/toolOptions.ts:139 (withToolOptionDefault)
- scenario: A tool declares a numeric option under a tip group and calls withToolOptionDefault(options, 'tip.size', 20) to set its starting size. Leaf lookup only checks root children, so the original default survives. The same dotted path works in setToolOption and toolOptionParams.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: root-only leaf lookup and replacement
- confidence: sure

## Nested numeric options cannot get step actions
- where: packages/routing/src/tools/toolOptionSteps.ts:65 (stepAction)
- scenario: A tool sets size to { option: 'tip.size', plus: 2 } for a numeric size inside its tip group. It gets no bracket or Shift-wheel bindings because the numeric leaf lookup checks only root keys. Fixing discovery alone would still make stepOption start from the default on each event because it also reads the resolved params as a flat map.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptions.ts
- size: function
- cause: flat lookup for a nested option path
- confidence: sure

## Clearing a clearable option revives its declared default
- where: packages/routing/src/tools/toolOptions.ts:276 (toolOptionParams)
- scenario: A tool declares a clearable numeric width with default 10. After changing it to 20, the last-operation panel clears it through keepToolOptions. The in-memory store records an explicit undefined, but resolving params treats that just like an absent entry and passes 10 to the next action. The option should stay cleared, as it does on the prefs surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit clears and missing entries resolve identically
- confidence: sure

## Chained numeric bounds depend on the declaration order
- where: packages/routing/src/tools/toolOptions.ts:278 (toolOptionParams)
- scenario: Declare width capped by limit, then limit capped by capacity. With width 80, limit 80, and capacity 40, the pass leaves width at 80 and returns limit 40. Declaring limit before width returns width 40 for the same inputs. In both orders the resolved width should satisfy the resolved limit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one order-dependent pass over sibling bounds
- confidence: sure

## Leaving a mode fails to restore another canvas's active tool
- where: packages/routing/src/tools/useModeDefaultTool.ts:26 (restoreOf)
- scenario: Two canvases share the active-tool provider and mount disjoint tool registries. Canvas A selects its brush. Canvas B enters a mode whose default is its anchors tool, replacing the shared brush. On mode exit, B rejects the saved brush because it is absent from B's local registry and leaves anchors active. The shared slot should return to A's brush while A remains mounted.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: design
- cause: shared slot restoration uses local activation eligibility
- confidence: sure

## An imperative hold survives removal of its tool from the registry
- where: packages/routing/src/tools/useTools.ts:239 (useTools)
- scenario: A canvas engages a temporary hand tool through engageHotkey, then removes that tool from its registry while the canvas stays mounted. Its hold remains on the shared stack until an explicit disengage or canvas unmount. Re-adding the tool makes the stale hold live again without another engage, and a sibling with the same tool id can see the stale hold while it is removed locally.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold lifetime follows canvas mount alone
- confidence: sure

## Declared shortcuts show duplicate chips for one activation key
- where: packages/routing/src/tools/toolShortcuts.ts:46 (declaredToolShortcuts)
- scenario: A host declares keybinding.key as ['v', 'V'] to name both event spellings of its select key. Matching is case insensitive. Outside an actions registry both chips appear because this path deduplicates raw strings. Inside one, bindingShortcuts deduplicates the two spellings and shows one chip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate shortcut projection omits key normalization
- confidence: sure

## A last-operation edit writes into a replacement option store
- where: packages/routing/src/tools/tuneToolOptions.ts:48 (tuneToolOptions)
- scenario: The last-operation panel captures a brush run with store A. The host reuses the canvas with a different toolOptionValues prop for another workspace. Editing the captured run calls the keeper with the original tool and options but looks up store B at write time, changing the new workspace's brush settings. The keeper should target the store used by the captured run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keeper resolves storage at edit time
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
packages/routing/src/tools/wheelSteps.ts

<!-- done: 8 findings, files read: 14 -->
