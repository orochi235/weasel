## An enable switch under a nested group is disabled by its own condition
- where: packages/prefs-schema/src/status.ts:275 (group)
- scenario: A group has enableIf reading g.advanced.on, with advanced a subgroup and on false. The subgroup receives the disabled status directly, so on is disabled and cannot turn the group back on. The equivalent switch under an object or a section stays live.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: function
- cause: group descent drops the switch exemption
- confidence: sure

## Point lookup at a wildcard union entry uses a single variant's restriction
- where: packages/prefs-schema/src/statusAt.ts:212 (ownerInside)
- scenario: A list of fills has linear and radial variants which both declare angle, with the linear angle disabled and the radial angle enabled. With linear declared first, prefStatusAt(schema, 'fills.*.angle', judge) reports disabled when the judge cannot resolve the wildcard tag, but applyPrefConditions leaves that same path out of disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved variants use first matching owner instead of agreement
- confidence: sure

## Shared nested-list fields lose root restrictions that vary by outer entry variant
- where: packages/prefs-schema/src/status.ts:322 (applyPrefEntryConditions)
- scenario: A list of sections has two item variants, both declaring a list called rows. The first variant's row field size has enableIf reading a false root toggle and the second's size has no condition. The schema pass leaves the wildcard path unmarked because the variants disagree. The first variant's concrete entry pass uses ALWAYS inside rows, and the concrete row pass skips size's root-only condition as already applied. The first variant's size should be disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root checks lost across the nested entry boundary
- confidence: sure

## keepHidden drops empty hidden groups and sections
- where: packages/prefs-schema/src/status.ts:217 (section)
- scenario: A schema editor uses keepHidden to pick a hidden section or group that has no children yet. Even though keepHidden promises to keep every node whose showIf fails, the empty-node branch removes it and deletes its hidden mark. The same happens for groups at line 279.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-node pruning overrides keepHidden
- confidence: sure

## Display conversion and formatting disagree at ordinary decimal ties
- where: packages/prefs-schema/src/unit.ts:145 (resolvePrefUnit)
- scenario: Resolve a unit with scale 1 and places 2 and pass 1.005 to both methods. toDisplay returns 1 because toFixed rounds the binary value, while format returns '1.01' through Intl.NumberFormat. Consumers of the same unit show two different rounded numbers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: different rounding implementations
- confidence: sure

## Object-literal unit methods lose their receiver during formatting
- where: packages/prefs-schema/src/unit.ts:117 (methodOf)
- scenario: Define a function unit as an object literal with suffix '%', a toDisplay method that uses this.suffix to decide whether to multiply by 100, and the inverse fromDisplay method. The resolved toDisplay can be called as a method, but the synthesized formatter calls the copied function bare, where this is undefined and reading suffix throws. Both operations should use the declared unit's receiver.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: own methods are returned unbound
- confidence: sure

## The property-test helpers disagree with the supported representation of dotted union tags
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:239 (valueOf)
- scenario: Use the fixture's valueOf on a union with tag 'paint.type' and a variant 'solid'. It generates an own key named 'paint.type' instead of nesting type under paint. The fixture's admits accepts that generated value and rejects the equivalent correctly nested non-default value, while prefVariantOf resolves only the nested value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture treats the discriminator path as a literal key
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 7 findings, files read: 5 -->
