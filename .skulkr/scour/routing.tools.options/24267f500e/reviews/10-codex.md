## A nested numeric option never gets size or strength actions
- where: packages/routing/src/tools/toolOptions.ts:182 (toolOptionLeaf)
- scenario: Declare a number under the `tip` group and set `size: { option: 'tip.size', plus: 1 }`. The nested value reaches the action params and prefs, but the step-action factory finds no leaf and silently omits the bracket and wheel bindings. Reading a dotted leaf and stepping its nested param should work together.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts, packages/routing/src/tools/toolOptions.ts
- size: function
- cause: step lookup and current-value read only inspect top-level keys
- confidence: sure

## A mode's late default can leave a removed tool in the active slot
- where: packages/routing/src/tools/useModeDefaultTool.ts:60 (useModeDefaultTool)
- scenario: Enter a mode whose default tool is supplied by a lazy-loaded extension while Select is active. Switch to Hand and remove Select from the registry before the extension loads. The late default installs but records Select as its restore target. On leaving the mode, the missing Select is discarded and the mode's default stays active. The late activation should restore the available tool it displaced.
- evidence: read
- severity: medium
- size: function
- cause: late activation records the entry-time id even when it is no longer registered
- confidence: sure

## Shared numeric options lose the sibling values their persisted bounds need
- where: packages/routing/src/tools/toolOptionPrefs.ts:212 (toolOptionsPrefs)
- scenario: A brush declares a shared size with `minAt: read => Number(read('minimum') ?? 1)` and a private minimum defaulting to 10. Schema generation moves size into `shared` while minimum stays with the brush. The prefs schema still applies the original callback at the new location, where it cannot read the brush's minimum. Runtime tool params resolve the sibling from the brush's options and clamp to 10, while the generated prefs schema exposes a lower minimum. The split layout must account for the changed bound scope.
- evidence: read
- severity: medium
- size: design
- cause: path-sensitive bounds survive schema relocation
- confidence: likely

## Equivalent separately constructed tool options are rejected as conflicting
- where: packages/routing/src/tools/toolOptionPrefs.ts:209 (toolOptionsPrefs)
- scenario: Build two instances of the same polygon tool with the same sides and share arguments, then supply both to one host's prefs schema. The polygon hook constructs an options object for each instance via `withToolOptionDefault`. The schema builder throws that they declare different options even when their declarations match, although its contract places repeated declarations once.
- evidence: read
- severity: low
- size: line
- cause: reference equality used to compare option declarations
- confidence: sure

## Clearing a numeric option restores its starting default
- where: packages/routing/src/tools/toolOptions.ts:276 (toolOptionParams)
- scenario: Declare a clearable numeric Spacing option with a starting default of 12. Set it to 16, then clear it through the last-operation panel. The panel writes an explicit undefined, but the next run and options row resolve it to 12. The numeric prefs contract allows a starting default and says an explicit clear reads as unset.
- evidence: read
- severity: medium
- size: function
- cause: explicit unset and a missing slot collapse into the same fallback
- confidence: sure

## A bound can read a sibling before that sibling is clamped
- where: packages/routing/src/tools/toolOptions.ts:278 (toolOptionParams)
- scenario: Declare brush size before minimum size, with size bounded below by minimum size and minimum size bounded below by a third option. With values size 4, minimum size 5 and the floor 10, the result is size 5 and minimum size 10. Reversing the first two declarations yields size 10. The action should receive a size within the bounds of the final sibling values in either order.
- evidence: read
- severity: medium
- size: design
- cause: constraints are applied in one mutable declaration-order pass
- confidence: sure

## An immediate invocation after switching tools uses the outgoing tool's options
- where: packages/routing/src/tools/useToolOptionValues.ts:57 (useToolOptionTunings)
- scenario: A canvas host activates the star tool with `tools.setActive('star')` and invokes the shared insert action in the same event, before React renders. The active-tool node updates synchronously, but the tuning reads the last rendered `tools.routed` from its ref and still supplies the outgoing tool's params. The same sequence split across two renders uses the star's params.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useToolOptionValues.ts, packages/routing/src/contributions/useContributions.ts, packages/core/src/canvas/SceneCanvas/useContributionRoles.ts
- size: design
- cause: invocation-time tuning uses a render snapshot of routing
- confidence: sure

## A burst of line-mode wheel notches skips size steps
- where: packages/routing/src/tools/toolOptionSteps.ts:105 (wheelSizeAction)
- scenario: Turn a mouse wheel two notches in quick succession on a browser that emits one line-mode event with deltaY 3 for each notch. The dispatcher sends converted pixel deltas and preserves deltaMode. The first notch steps at once, but the next is treated as partial trackpad travel below the 60 px threshold. Each discrete notch should step once, as documented by the wheel stepper.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts, packages/routing/src/tools/wheelSteps.ts
- size: function
- cause: pixel travel threshold also applied to discrete line-mode events
- confidence: likely

## Repeated tool activation aliases can display as separate fallback shortcuts
- where: packages/routing/src/tools/toolShortcuts.ts:46 (declaredToolShortcuts)
- scenario: Declare a tool keybinding with `key: ['[', '{'], shift: true` to cover the reported spellings of the same bracket key, or `key: ['v', 'V']` for a case-insensitive letter. A tools consumer outside an actions scope gets two shortcuts, while the live bindings projection collapses them to one. The same declaration should have the same shortcut projection in both contexts.
- evidence: read
- severity: low
- size: function
- cause: fallback deduplicates raw strings instead of using the shared keycap projection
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
<!-- done: 9 findings, files read: 14 -->
