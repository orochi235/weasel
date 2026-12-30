## An alias cannot rename an action that declares a button label
- where: packages/prefs-kernel/src/alias.ts:54 (prefAliasedLeaf)
- scenario: Give an action leaf the label "Reset view", then put it in a second location through an alias named "Reset this view". The alias replaces the target's name but copies its label unchanged. The row still displays "Reset view" because useLeafAction gives label precedence, even though the same alias is found under "Reset this view" in settings search.
- evidence: read
- severity: low
- fix:
- size: function
- cause: copied action label overrides alias name
- confidence: sure

## A stored stop outside a nonlinear unit's domain becomes a NaN slider stop
- where: packages/prefs-kernel/src/displayBounds.ts:48 (shownStops)
- scenario: Put a stored zero stop on a slider with a dynamic minimum. Use the attenuation unit from packages/prefs-schema/src/helpers.test.ts, which takes the logarithm of the stored value minus an offset in the offset-log example. Once the minimum tightens above the offset, the stop should clamp to the valid range as other outside stops do. Concretely, with toDisplay(s) = -Math.log(s - 10), resolved bounds 20 through 100 and a stop at 0, the result contains NaN because conversion comes before clamping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clamping only after unit conversion
- confidence: sure

## Bound rounding can return the same out-of-range value its round-trip check rejected
- where: packages/prefs-kernel/src/displayBounds.ts:103 (shownBound)
- scenario: Use a scale-1 slider shown to one decimal place with a minimum computed as 0.1 + 0.2. The nearest display value is 0.3, which fromDisplay stores as exactly 0.3, below the declared minimum of 0.30000000000000004. keeps rejects it, but wholeBy snaps the quotient to 3 anyway, returning the rejected 0.3 as the minimum. The first valid displayed value is 0.4.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback rounding bypasses the round-trip check
- confidence: sure

## Builders can return a leaf with its required description missing
- where: packages/prefs-kernel/src/build.ts:26 (builtLeaf)
- scenario: An app collects optional help text as `string | undefined` and passes `pref.number('Size', 4, { description: help })`. When help is absent, the builder overwrites its empty-string default with undefined but returns a leaf promising a string. JSON export then omits the required field, and an alias with this undefined description also fails the empty-string check that would inherit help from its target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional input overwrites a required default
- confidence: sure

## Action leaves accept storage options that can never take effect
- where: packages/prefs-kernel/src/action.ts:19 (PrefActionBase)
- scenario: Declare a toolbar action using `pref.action('edit.reset', { auto: { on: true } })`. The builder and leaf types accept and retain auto, although actions hold no stored value and can never start in auto mode. The same inherited storage options are accepted on action-group leaves. These declarations should be rejected by the types.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/build.ts
- size: design
- cause: valueless action types inherit value storage fields
- confidence: sure

## A cyclic condition overflows the stack when a surface evaluates it
- where: packages/prefs-kernel/src/condition.ts:123 (eachPartOnce)
- scenario: A schema composer builds a conjunction using a mutable `PrefCondition[]`, then accidentally appends the conjunction itself while adding shared clauses. This typechecks. isPrefCondition recognizes the cycle, but group resolution leaves the condition in the schema and prefJudge sends it to prefConditionHolds. The traversal caches results only after visiting descendants, so rendering recurses until it throws instead of rejecting the invalid condition safely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: memoization tracks completed parts only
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
<!-- done: 6 findings, files read: 11 -->
