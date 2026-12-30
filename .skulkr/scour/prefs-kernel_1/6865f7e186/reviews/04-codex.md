## The named-action builder accepts a callback that can never run
- where: packages/prefs-kernel/src/build.ts:114 (pref.action)
- scenario: `pref.action('view.reset', { run: () => resetLocalView() })` typechecks and keeps the callback on the leaf. The renderer only attempts the named action, even if the registry has no matching action. The named-action builder should reject the unused callback so callers cannot mistake it for a handler or fallback.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: builder options include the callback field from PrefAction
- confidence: sure

## A renamed alias of an explicitly labeled action still draws the target's label
- where: packages/prefs-kernel/src/alias.ts:53 (prefAliasedLeaf)
- scenario: Alias a registered action leaf whose `name` is “Reset” and whose `label` is “Reset settings”, with an alias named “Restore defaults”. The alias helper changes the name and leaves the target's label in the result. Both the action button and menu prefer that label, so the alias draws “Reset settings” despite its documented name override.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: target action label survives an alias rename
- confidence: sure

## A chain of aliases bypasses an intermediate alias's disabled condition
- where: packages/prefs-kernel/src/alias.ts:22 (prefAliasTarget)
- scenario: Put a second alias on another page pointing to a first alias with `enableIf: { path: 'unlocked' }`, and leave the real setting enabled. With `unlocked` false, the first alias is disabled and the second remains editable. Resolution returns only the terminal path, so `prefAliasStatus` checks the outer alias and the real setting while skipping the intermediate control that the outer alias points to.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/statusAt.ts
- size: function
- cause: alias resolution discards intermediate paths before status checks
- confidence: sure

## Action declarations accept value-storage options that the store ignores
- where: packages/prefs-kernel/src/action.ts:20 (PrefActionBase)
- scenario: Define a reset button with `auto: { on: true }` or `scopes: [{ selector: 'profile' }]`, as on an ordinary setting. The action's inherited fields accept value-storage instructions even though the leaf has no value or store path. A declaration should reject those options. The same issue applies to the action-group leaf.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: valueless action leaves inherit value-storage attributes
- confidence: sure

## A builder using a typed optional encoding can promise the wrong store value type
- where: packages/prefs-kernel/src/build.ts:19 (PrefBuiltLeaf)
- scenario: A host makes an Italic toggle with `pref.boolean('Italic', false, options)`, where a helper returns `options` typed as `{ encoding?: PrefBooleanEncoding }` and supplies a bridge storing a font-style string in text editors. The return type preserves an optional encoding. `PrefHeldValueOf` detects only required encodings, so the store's typed getter promises a boolean even on the encoded branch, and its setter accepts booleans where the field expects stored font-style data. The builder should either describe both configurations' types or require the host to narrow its configuration first.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/paths.ts
- size: design
- cause: optional encoding is interpreted as absent by value-type inference
- confidence: sure

## Rounded display bounds can still store outside the allowed range
- where: packages/prefs-kernel/src/displayBounds.ts:103 (shownBound)
- scenario: A slider shown in tenths with `{ scale: 1, places: 1 }` gets its lower bound by adding two sibling dimensions, 0.1 and 0.2, in `minAt`. After resolving that bound, the nearest displayed minimum, 0.3, fails the round-trip check against 0.30000000000000004. The fallback treats the excess above three quanta as binary dust and returns 0.3 anyway. Where the next shown value fits the range, the minimum should advance to 0.4.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: fallback returns the same rounded quantum after its round trip fails
- confidence: sure

## A nonlinear step at the upper end can be measured outside the range
- where: packages/prefs-kernel/src/displayBounds.ts:87 (nonlinearStep)
- scenario: Show a setting with stored range 0–1, default 1 and step 0.1 as a square root, with squaring as the inverse. The step is calculated from 1 to 1.1, beyond the maximum, so the first downward display step is about 0.0488. Measuring the legal step from 1 to 0.9 gives about 0.0513. The displayed decrement therefore moves the stored value by less than the declared step where the default sits.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: default probe always steps upward regardless of available range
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

<!-- done: 7 findings, files read: 11 -->
