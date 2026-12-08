## Builder options can overwrite the required kind, name and default
- where: packages/prefs-schema/src/build.ts:14 (leaf)
- scenario: Pass a reusable number schema as the third argument to `pref.number('Width', 24, previousNumber)`. TypeScript accepts the variable structurally as options, but its old name and default overwrite the explicit arguments. A broader options object can also overwrite the discriminator. The enum builder has the same spread order, and the action builders let a reused leaf overwrite the requested action or group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spreading structurally typed options after reserved fields
- confidence: sure

## Enum labels leave supplementary-plane lowercase initials unchanged
- where: packages/prefs-schema/src/build.ts:17 (labeled)
- scenario: Give `pref.enum` a bare option beginning with Deseret lowercase 𐐨. The generated label still begins with 𐐨 instead of uppercase 𐐀 because only the high surrogate is passed to `toUpperCase`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: indexing a UTF-16 code unit as a character
- confidence: sure

## Sparse membership arrays change their meaning after JSON export
- where: packages/prefs-schema/src/condition.ts:83 (formOf)
- scenario: Construct `in` with `new Array<string>(2)` and fill only the second slot. The validator and evaluator skip the hole, but JSON writes it as `null`. A condition that does not match a missing setting before export starts matching it after import. The validator should reject the missing operand.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array validation skips holes
- confidence: sure

## An identity-cached group resolution ignores later schema edits
- where: packages/prefs-schema/src/groupConditions.ts:70 (resolvePrefGroupConditions)
- scenario: Resolve a mutable schema with `g.axis.enableIf` reading `on` from its group. Update the axis condition to read `available`, then resolve the same root again. The cached copy still reads `g.on` and can leave the axis disabled while `g.available` is true.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: identity-only cache over mutable schema contents
- confidence: sure

## Nesting overlapping paths can mutate caller-owned values or throw on frozen ones
- where: packages/prefs-schema/src/helpers.ts:254 (nestPrefValues)
- scenario: Pass `{ box: Object.freeze({ width: 5 }), 'box.height': 10 }` as the flat values. Nesting installs the input object by reference and then tries to define `height` on it, throwing. With an unfrozen object, the same call adds `height` to the caller's original value while building the new tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: in-place writes into borrowed flat values
- confidence: sure

## A linear unit offset can erase the display step and reverse-bound detection
- where: packages/prefs-schema/src/helpers.ts:37 (prefDisplayBounds)
- scenario: A number with `max: 20`, `default: 0`, `step: 1` and a linear unit of `{ scale: -1, offset: 1e16 }` loses its step. The converted points at 0 and 1 round to the same float, producing step 0. The same subtraction in direction detection leaves the stored maximum on the display maximum side, even though it should be the display minimum. Linear step size and direction are determined by the scale itself.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtracting converted points for known linear scale
- confidence: sure

## Reciprocal units can put a one-sided limit on the wrong end of a slider
- where: packages/prefs-schema/src/helpers.ts:59 (decreasing)
- scenario: A clearable exposure-time pref has no default, stores positive seconds with `min: 0.001`, and displays reciprocal shutter speed via `toDisplay: n => 1 / n`. The direction check has no min/max or default pair and rejects its 0-to-1 probe because 0 converts to infinity. It returns a display minimum of 1000 when 1000 should be the display maximum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction probes miss the finite domain beside the declared bound
- confidence: sure

## An alias loses the explanation for its own disabled state
- where: packages/prefs-schema/src/alias.ts:56 (prefAliasedLeaf)
- scenario: A quick-settings alias has `enableIf: { path: 'ready' }` and `disabledReason: 'Connect first'`. When disconnected, the status walk disables the alias as requested, but the rendered leaf takes its disabled reason from the target. The alias's row shows no explanation, or shows the target's unrelated explanation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: merge carries the target's disabled reason and drops the alias's
- confidence: sure

## An endless-number condition changes meaning after JSON export
- where: packages/prefs-schema/src/condition.ts:67 (isValue)
- scenario: An action uses `activeIf: { path: 'timeout', is: Infinity }` to latch while an endless timeout is selected. The condition passes validation and matches the stored infinity. JSON writes its operand as `null`, so reimporting it matches an unset timeout instead. An accepted condition needs an intact round trip, or validation needs to reject the nonserializable operand.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: plain-data conditions accept nonfinite JavaScript numbers
- confidence: sure

## Type-checked conditions can take different paths in validation and evaluation
- where: packages/prefs-schema/src/condition.ts:54 (PrefCondition)
- scenario: Assign `{ path: 'ready', all: [] }` to a `PrefCondition`. TypeScript permits the two known keys from the union. Runtime evaluation takes the empty `all` branch and always enables the control, while validation rejects the same condition as malformed. The typed forms need to enforce the same exclusivity as validation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: structural union allows keys from multiple condition forms
- confidence: sure

## Action label documentation omits the registered label fallback
- where: packages/prefs-schema/src/action.ts:31 (PrefAction)
- scenario: An action author leaves `name` empty and omits `label`, expecting an empty label from the documented default. The renderer uses the registered action's label, as the builder documents. The interface should describe the same fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete default-value documentation
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 11 findings, files read: 8 -->
