## A group disables the switch in its nested subgroup
- where: packages/prefs-schema/src/status.ts:275 (group)
- scenario: A root group enabled by `advanced.on` contains subgroup `advanced` with an `on` boolean initially false. The subgroup inherits the disabled status without a switch exception, so the user cannot turn it on. The same switch directly inside the root stays enabled.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: function
- cause: group descent drops the switch owner
- confidence: sure

## A union tag inherits the disability it is supposed to lift
- where: packages/prefs-schema/src/statusAt.ts:212 (ownerInside)
- scenario: A union enabled by its own tag, such as `stroke.kind is solid`, currently holds `none`. Asking for the tag's status at `stroke.kind` returns the disabled union owner because the tag is synthesized separately from the variant fields. The selector should stay enabled so the user can choose solid.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: union traversal omits the synthesized tag
- confidence: sure

## A hidden variant field disappears from the agreement check
- where: packages/prefs-schema/src/status.ts:123 (leaf)
- scenario: A list has union items whose two variants both declare `width`. A root condition hides width in one variant and a different condition disables width in the other. With default options, the hidden variant never adds width to `seen`, so the schema pass marks `rows.*.width` disabled as though both variants agreed, even though the hidden variant did not mark it disabled.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: visibility pruning precedes path accounting
- confidence: likely

## A wildcard union field takes the status of the first variant
- where: packages/prefs-schema/src/statusAt.ts:213 (ownerInside)
- scenario: A list item union declares width in both variants. The first variant disables width while a root flag is false and the second allows editing it. With the flag false, a normal prefJudge cannot read the tag at `rows.*.type`. `prefStatusAt` returns disabled from the first variant, while `applyPrefConditions` correctly leaves the wildcard width unmarked. Reversing variant declaration order changes the point answer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unresolved variants are searched until the first match
- confidence: sure

## Conversion and formatting round the same display value differently
- where: packages/prefs-schema/src/unit.ts:143 (resolvePrefUnit)
- scenario: With scale 1 and places 2, `toDisplay(1.005)` returns 1 through `toFixed`, while `format(1.005)` prints `1.01` through `Intl.NumberFormat`. An editable field and formatted readout using the same unit can show different values at a decimal midpoint.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: two rounding implementations
- confidence: sure

## Inline unit methods lose their receiver
- where: packages/prefs-schema/src/unit.ts:117 (methodOf)
- scenario: An inline function unit defines `toDisplay(n) { return n / this.fromDisplay(1); }` and `fromDisplay(n) { return n * 2; }`. Direct conversion works, but the resolved unit's fallback formatter invokes the unbound `toDisplay` and throws on `this.fromDisplay`. Consumers that destructure the resolved conversion, such as displayBounds, hit the same failure.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: binding depends on property ownership
- confidence: sure

## A dotted map key loses its switch exception in the schema pass
- where: packages/prefs-schema/src/statusAt.ts:84 (pathReads)
- where: packages/prefs-schema/src/statusAt.ts:81 (pathReads)
- scenario: A group is enabled by `presets.office\.east.on`, where `office.east` is one map key. With that switch off, the schema walk tries to exempt `presets.*.on`. Splitting the escaped key at every dot makes the wildcard consume only `office\`, leaving `east` where the walk expects `on`. The walk disables the switch path, while a point query using the escaped concrete path can spare it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: wildcard matching splits escaped dots
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 7 findings, files read: 5 -->
