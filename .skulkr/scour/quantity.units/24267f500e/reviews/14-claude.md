## resolveScoped/formatScoped apply a scope's offset to sizes, while scaleBar treats lengths as offset-free
- where: packages/quantity/src/scope.ts:31 (toRoot), packages/quantity/src/scope.ts:41 (fromRoot)
- scenario: a scope `{ system: METRIC_MM, scale: { factor: 1/25.4, offset: 10 } }` (a sub-frame whose origin sits 10in over). `scopesOf` documents its result as what `resolveScoped` takes "for a value that positions or sizes `id`", so a node width of `{ value: 254, unit: 'mm' }` resolves to 10 + 10 = 20in instead of 10in, and `formatScoped` of a 10in width reads back as 0mm. `scaleBar`'s `lengthInRoot` answers the same question the other way ("A length has no offset") by multiplying factors only. Sizes should convert by factors alone, as scaleBar does; only positions take the offset.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/quantity/src/scaleBar.ts
- size: function
- cause: one affine conversion used for both points and lengths
- confidence: sure

## resolveScoped accepts an empty scope list that formatScoped rejects
- where: packages/quantity/src/scope.ts:57 (resolveScoped)
- scenario: `resolveScoped(5, [])` returns 5 and `resolveScoped({value:1,unit:'ft'}, [])` throws "requires a UnitSystem". But `formatScoped(5, 'in', [])` throws "scopes is empty; pass at least the root scope". The two halves of one round trip disagree on whether `[]` is valid. A caller that forgot the root scope gets a silent identity on read and only fails on write, or fails with a misleading message for a tagged value.
- evidence: read
- severity: low
- cause: missing empty-scopes guard on one path
- confidence: sure

## scaleBar labels a short custom length as "0<unit>"
- where: packages/quantity/src/scaleBar.ts:69 (scaleBar)
- scenario: `lengths: [{ value: 0.0004, unit: 'in' }]` (or any choice under half a thousandth of the smallest unit). Nothing reaches 1 of a unit, so `chosen` falls back to `units[0]`, and `LENGTH` (`maxPlaces: 3`) writes 0.0004 as `0in`. The bar then has a nonzero `px` with a label that says zero. The label should keep enough places to show the length, or the length should be written in a form that shows it.
- evidence: read
- severity: low
- cause: fixed 3-place label format
- confidence: likely

## A stored UnitExpr nested past MAX_DEPTH overflows the stack instead of throwing the depth error
- where: packages/quantity/src/unitExpr.ts:184 (resolveNode)
- scenario: the type is documented as plain data that "a stored expression" keeps, and `resolveUnitExpr` takes a `UnitExpr` directly. One that was built or deserialized rather than parsed (for example, a `neg` chain or a right-nested `add` 20k levels deep) recurses once per level in `resolveNode`, with no depth guard, and throws a bare `RangeError: Maximum call stack size exceeded`. Only `parseUnitExpr` enforces `MAX_DEPTH`. The resolver should apply the same limit and give the same message.
- evidence: read
- severity: low
- cause: depth limit only on the parse path
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 4 findings, files read: 7 -->
