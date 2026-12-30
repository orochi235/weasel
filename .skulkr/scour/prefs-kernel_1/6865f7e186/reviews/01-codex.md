## An alias name fails to replace an action leaf’s explicit button label
- where: packages/prefs-kernel/src/alias.ts:59 (prefAliasedLeaf)
- scenario: Give a registered action leaf the label `Reset all settings` and put an alias named `Reset` on a compact surface. The alias sets the merged leaf’s name to `Reset` but copies the target’s label. `useLeafAction` reads the explicit label before the name, so the button still says `Reset all settings` while the alias is indexed under `Reset`.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/alias.test.ts
- size: line
- cause: action label survives the alias’s name override
- confidence: sure

## The registered-action builder accepts a callback it can never run
- where: packages/prefs-kernel/src/build.ts:114 (pref.action)
- scenario: Add `{ run: ({ write }) => write('view.grid', false) }` to a `pref.action('edit.reset', ...)` call. The options type accepts and contextually types the callback, but the resulting button takes the registered-action branch and the callback never runs, even when that action is missing. The builder’s options should exclude a callback because its required first argument always selects registered dispatch.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/action.typetest.ts
- size: design
- cause: builder options include the literal leaf’s ignored callback
- confidence: sure

## Rounded display bounds can reuse a tick that fails their own inverse check
- where: packages/prefs-kernel/src/displayBounds.ts:103 (shownBound)
- scenario: Use a number slider with `min: 0.1 + 0.2`, `max: 1` and `unit: { scale: 1, places: 1 }`. The nearest display tick is `0.3`, whose inverse falls below the stored minimum. The fallback snaps to the same tick through `wholeBy`, so the slider offers `0.3` as a bound even though the store clamps it. The first display tick whose inverse satisfies the bound is `0.4`.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/helpers.test.ts
- size: function
- cause: rounded fallback bypasses the inverse bound check
- confidence: sure

## Branch builders can copy a discriminator that changes how the result is walked
- where: packages/prefs-kernel/src/build.ts:95 (pref.group)
- scenario: Use an existing section as the options argument to `pref.group('Appearance', { grid }, section)` to carry over its description and icon. A `PrefSection` is structurally assignable to those options. The spread also copies `members`, so `isPrefSection` classifies the returned group as a section and the condition resolver walks the old section’s members while skipping the supplied `grid` child. The section builder has the same issue if it takes options from a leaf and copies its `kind`.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/groups.test.ts
- size: function
- cause: branch options copy fields used to distinguish schema node shapes
- confidence: sure

## Action callbacks are promised value access on a standalone button that discards writes
- where: packages/prefs-kernel/src/action.ts:4 (PrefActionContext)
- scenario: Render the exported `ActionLeaf` with its optional `source` omitted, as the standalone run example in `ActionLeaf.test.tsx` does, then use the documented `write('view.grid', false)` in the callback. The enabled button invokes the callback, but `write` silently does nothing and `read` always returns `undefined`. The public callback contract promises surface values on every surface that draws it and gives the callback no way to tell whether it has them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/ActionLeaf.tsx, packages/ui/src/components/Prefs/useLeafAction.tsx
- size: design
- cause: callback contract hides the optional action source
- confidence: sure

## Files read

packages/prefs-kernel/src/action.ts
packages/prefs-kernel/src/action.typetest.ts
packages/prefs-kernel/src/alias.ts
packages/prefs-kernel/src/bounds.ts
packages/prefs-kernel/src/build.ts
packages/prefs-kernel/src/condition.ts
packages/prefs-kernel/src/condition.typetest.ts
packages/prefs-kernel/src/displayBounds.ts
packages/prefs-kernel/src/groupConditions.ts
packages/prefs-kernel/src/groupConditions.typetest.ts
packages/prefs-kernel/src/groups.ts
<!-- done: 5 findings, files read: 11 -->
