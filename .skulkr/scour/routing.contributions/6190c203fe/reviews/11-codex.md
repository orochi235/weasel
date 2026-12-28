## An offhand override with two modifier keys engages a tool that cannot respond to its drag
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Rebind Space-for-hand with `overrideBindings` to `{ kind: 'keyHeld', key: ['Shift', 'Alt'] }`. Both keys are supported alternatives by the key matcher. Either key engages hand, but its unmodified pan drag still forbids the physical modifier. A drag should work with either hold key.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.ts, packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: modifier inferred from the declaration instead of the key that engaged the hold
- confidence: sure

## A second declaration of an offhand key can erase the first declaration's mode eligibility
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Extend the shared-provider setup in `useOffhandAction.test.tsx` so the older caller declares Space-for-hand without tags and the newer caller declares Space-for-hand with `path.edit`. In its limited mode, the newer binding is barred and the older one has already been discarded. Space should still engage the older caller's hand, just as a barred newer binding falls through when the two callers use different tool ids.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: hold deduplication ignores capability tags
- confidence: sure

## A tool installed in both slots loses active-tier routing on SceneCanvas
- where: packages/routing/src/contributions/routedEntries.ts:23 (routedEntries)
- scenario: Pass the same focusable tool object in both `useTools` slots, as its options explicitly permit. The focused tool's binding and an earlier ambient entry's binding both match an ordinary click. `slotSources` merges the tool's roles for `useContributions`, but the canvas dispatcher rebuilds the map with `routedEntries` and keeps the ambient copy wholesale. For a tool that relies on the registry slot to add `focus: true`, the binding becomes ambient and loses the click. The focused tool should retain active-tier routing.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts, packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
- size: function
- cause: dispatcher replacement discards merged slot eligibility
- confidence: sure

## The mode machine binds a commit key for the resting state
- where: packages/routing/src/contributions/modeShortcuts.ts:119 (createModeMachineShortcuts)
- scenario: Extend the strict `normal` definition used in `modeMachineShortcuts.test.ts` with `commit: { shortcut: 'Enter' }`. In normal mode, Enter runs the enabled `mode.normal.commit` action ahead of an ungated ambient Enter binding. The machine opens no transaction for normal, so `commitMode` does nothing and Enter is consumed. A resting-mode shortcut with no machine operation should let the key fall through.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: resting definition treated as a committable mode when generating machine actions
- confidence: sure

## Rebinding an offhand key during its hold can disable the engaged tool
- where: packages/routing/src/contributions/heldModifier.ts:28 (heldModifierFor)
- scenario: Hold Shift to engage the click tool from `useContributions.offhandModifier.test.tsx`, then install an override changing its hold to Space before releasing Shift. The active hold still came from Shift, but `scopeBindings` reads the current override and starts rejecting Shift-click. The old hold should keep recognizing Shift-click until release, or the rebind should end that hold immediately.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.ts
- size: design
- cause: live override used to interpret an already-started hold
- confidence: sure

## The documented ambient-only installation leaves mode exit keys unreachable
- where: packages/routing/src/contributions/modeShortcuts.ts:90 (createModeShortcutsContribution)
- scenario: Follow the factory's `<SceneCanvas ambient>` installation example from the routing changelog with a registry containing normal and path-edit. Enter path-edit with its registered Enter shortcut, then press its Escape shortcut. SceneCanvas still publishes rule-context mode normal when its `modes` prop is omitted, so the exit action is rejected before its registry-backed `enabled` can approve it. The installation needs to wire the same registry into both readers, and the example should pass it via `modes`.
- evidence: read
- severity: medium
- fix: packages/routing/CHANGELOG.md, docs/guide/content/reference/05-input/19-modes-and-capabilities.md
- size: line
- cause: documented installation supplies a registry to only one mode gate
- confidence: sure

## An overridden action invalidates the conflict report on unrelated registry updates
- where: packages/routing/src/contributions/useContributions.ts:214 (useRouteConflictReport)
- scenario: Install an action with an overridden default binding that collides with an ambient entry. Then run an unrelated operation that updates the actions tree through the last-operation keeper. The registry rebuilds its list and `overrideActionBindings` returns a fresh descriptor for the unchanged overridden action. The hook sees a different identity key and emits the same conflict warning again even though both routes and their gates stayed the same.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: conflict signature tracks resolved descriptor identity rather than route content
- confidence: sure

## Files read
packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/checkTags.ts
packages/routing/src/contributions/conflictSig.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/routedEntries.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/contributions/useOffhandAction.ts
<!-- done: 7 findings, files read: 12 -->
