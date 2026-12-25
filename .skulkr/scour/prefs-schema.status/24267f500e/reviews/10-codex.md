## A group can disable the switch inside its nested group
- where: packages/prefs-schema/src/status.ts:275 (group)
- scenario: A root group's enableIf reads appearance.on=true, with on inside the appearance subgroup. When on is false, the subgroup inherits a disabled status and its switch cannot turn the group back on. A switch inside an object or section is spared along the way. Point lookup repeats the same subgroup decision.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: function
- cause: subgroup traversal drops switch inheritance
- confidence: sure

## Point lookup gives the first variant sole control of a shared field when the judge names no variant
- where: packages/prefs-schema/src/statusAt.ts:217 (ownerInside)
- scenario: Use the documented judge over multiple values with different fill types. The judge names neither variant. Both declare angle, but only the second disables it under a root flag. The schema pass includes fill.angle in disabled while prefStatusAt reports it enabled. Reordering the variants changes only the point answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-match lookup after an ambiguous variant selection
- confidence: sure

## A wildcard union entry lookup ignores disagreement among variants
- where: packages/prefs-schema/src/statusAt.ts:212 (ownerInside)
- scenario: In the list item from status.union.test.ts where only linear disables angle, ask for fills.*.angle with lock true and linear declared first. No concrete tag is held at the wildcard path. Point lookup returns disabled from linear, while the schema pass leaves the wildcard unmarked because radial enables it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wildcard lookup selects one variant instead of checking agreement
- confidence: sure

## The property-test helpers misread and misgenerate dotted union tags
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:192 (admits), packages/prefs-schema/src/testing/pbt.fixture.ts:239 (valueOf)
- scenario: Pass the supported paint.type union from union.test.ts to valueOf. It generates a literal paint.type key that prefVariantOf cannot read. Conversely, a non-default value with a correctly nested paint.type tag fails admits. The fixture can pass its own generated values while exercising fallback behavior in production.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flat property access and construction for a nested tag
- confidence: sure

## Unit conversion and unit formatting round the same decimal differently
- where: packages/prefs-schema/src/unit.ts:145 (resolvePrefUnit)
- scenario: With scale 1 and places 2, a stored value of 1.005 gives toDisplay(1.005) === 1 through toFixed, but format(1.005) === '1.01' through Intl.NumberFormat. A consumer using the numeric display conversion and one using the text formatter show different hundredths for the same setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate binary and decimal rounding paths
- confidence: sure

## A function unit with its own receiver-dependent method can throw when formatted
- where: packages/prefs-schema/src/unit.ts:117 (methodOf)
- scenario: An object-literal function unit uses a typed toDisplay method that reads this.suffix to select its conversion, and omits optional format. resolvePrefUnit(unit).format(30) calls that method as a bare function, so reading this.suffix throws. Inherited methods work because methodOf binds those to the source unit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: receiver binding depends on property ownership
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 6 findings, files read: 5 -->
