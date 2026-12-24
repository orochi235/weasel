## Enum and ramp builders accept a clearable option while promising a non-clearable result
- where: packages/prefs-schema/src/build.ts:80 (pref.enum), packages/prefs-schema/src/build.ts:96 (pref.ramp)
- scenario: Pass `{ clearable: true }` as the options bag when converting a clearable enum to builder syntax, with `'light'` as the positional default. The inferred generic options type admits the extra field and the builder copies it, producing a clearable enum with a string default while the returned type says `clearable?: false`. The builder should reject that combination or return a valid, accurately typed clearable leaf.
- evidence: read
- severity: medium
- size: design
- cause: inferred extra options are copied despite the fixed return type
- confidence: sure

## Rounded display bounds can drop a valid endpoint after subtracting a unit offset
- where: packages/prefs-schema/src/helpers.ts:85 (shownBound)
- scenario: A maximum of 0.3001 in a linear unit with offset 0.3, scale 0.01 and two display places should allow 0.01, which converts back to 0.3001. Subtracting the offset produces enough cancellation error that the scaled quotient falls below 1 by more than wholeBy's tolerance. With no minimum, flooring then gives a shown maximum of 0, excluding the valid endpoint.
- evidence: read
- severity: medium
- size: function
- cause: rounding tolerance does not account for cancellation in unit conversion
- confidence: sure

## Flattening sections allows two independent rows to claim the same value path
- where: packages/prefs-schema/src/helpers.ts:128 (prefSectionLeaves)
- scenario: Compose a section schema from two named sections, each with an `enabled` leaf for its own feature. The section keys disappear and both rows address `enabled`. The field picker offers both under the same path, while condition reading and alias lookup resolve that path to the first declaration. The shared walker should reject the ambiguous declarations instead of allowing the two rows to share storage silently.
- evidence: read
- severity: medium
- size: function
- cause: flattened keys are never checked for collisions
- confidence: sure

## A decreasing logarithmic unit can put a single maximum on the wrong end
- where: packages/prefs-schema/src/helpers.ts:60 (decreasing)
- scenario: A clearable positive ratio defaults to undefined, has a stored maximum of 1, and displays attenuation through `toDisplay: (ratio) => -20 * Math.log10(ratio)` and its inverse. With no declared step, the only samples are 1 to 0 and 0 to 1. Both include a nonfinite endpoint, so the code assumes an increasing conversion and returns a display maximum of 0. Valid ratios below 1 display above 0 and require a display minimum of 0 instead.
- evidence: read
- severity: medium
- size: function
- cause: all direction probes can land on the same domain boundary
- confidence: sure

## Number builder's return type omits the unset state of a clearable number
- where: packages/prefs-schema/src/build.ts:55 (pref.number)
- scenario: Convert a clearable numeric literal with a default of 5 into `pref.number('Width', 5, { min: 0, clearable: true })`. The generic bag accepts and copies `clearable: true`, and the control can clear the field, but the builder declares `clearable?: false`. A consumer using the inferred value type can treat an unset width as a number. Preserve the option in the return type or reject it at the call.
- evidence: read
- severity: medium
- size: design
- cause: clearability is copied from options and hardcoded false in the return type
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/condition.typetest.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groupConditions.typetest.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 5 findings, files read: 10 -->
