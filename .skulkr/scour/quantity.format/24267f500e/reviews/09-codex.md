## Instant display options allow combinations that throw during formatting
- where: packages/quantity/src/kinds/time.ts:39 (InstantDisplay)
- scenario: A clock requests `instant({ fields: { dateStyle: 'short', hour: '2-digit', minute: '2-digit' } })` to combine a short date with an hour and minute. The options type accepts it, then presenting any valid timestamp throws because Intl disallows mixing styles with individual fields. The display options should reject incompatible combinations at compile time.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: DateTimeFormat options expose mutually exclusive fields together
- confidence: sure

## Out-of-range finite instants produce text their display cannot read
- where: packages/quantity/src/kinds/time.ts:80 (instantKind.format)
- scenario: An ISO instant editor receives the bare Unix microsecond timestamp 1700000000000000 from a database. Interpreted as seconds, it exceeds the Date range, so the editor shows the raw digits. Submitting that unchanged text gives NaN because the ISO parser only accepts dates. The fallback should either round-trip or be explicitly presented as an invalid date.
- evidence: read
- severity: low
- fix:
- size: function
- cause: numeric fallback exists only on the formatting path
- confidence: sure

## Group separators in an exponent are silently removed
- where: packages/quantity/src/number.ts:172 (delocalized)
- scenario: Pasting `1e0,003` into an en-US numeric field commits 1000. The grouping matcher normalizes the exponent's `0,003` as a grouped integer before the scientific grammar checks it. The exponent has invalid scientific syntax and should be rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: locale grouping normalization ignores exponent boundaries
- confidence: sure

## Affine unit parsing disagrees with the unit conversion API at ordinary temperatures
- where: packages/quantity/src/number.ts:111 (readNumber)
- scenario: With `{ degC: { factor: 1, offset: 273.15 } }`, parsing `0.2degC` yields 273.34999999999997 K. Resolving the same tagged value through the unit system yields 273.35 K because that path uses decimal-aware addition. A field commit can differ from its corresponding tagged value even with an identity factor and one decimal place.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts
- size: function
- cause: affine parsing bypasses decimal-aware offset addition
- confidence: sure

## Retag returns a plain object typed as the caller's class
- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: An editor uses a class instance with own `value` and `unit` fields and a prototype `label()` method as its quantity model. The structural Tagged type accepts the instance, and TypeScript accepts `retag(model, 2).label()`, but the spread discards the prototype and that call throws.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return promises prototype members lost by object spread
- confidence: sure

## Files read

packages/quantity/src/kinds/time.ts
packages/quantity/src/localized.ts
packages/quantity/src/memo.ts
packages/quantity/src/nextChange.ts
packages/quantity/src/number.ts
packages/quantity/src/pbt.fixture.ts
packages/quantity/src/places.ts
packages/quantity/src/present.ts
packages/quantity/src/quantity.ts

<!-- done: 5 findings, files read: 9 -->
