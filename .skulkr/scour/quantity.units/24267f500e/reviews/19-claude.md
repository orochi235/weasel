## `parseUnitExpr` reads an imperial fraction `3/4in` as `3 / (4in)` and resolving it throws
- where: packages/quantity/src/unitExpr.ts:129 (parseUnitExpr, `product`/`primary`)
- scenario: `resolveUnitExpr('3/4in', { unitSystem: IMPERIAL_INCHES })`, or `'5ft 1/2in'`. The unit binds to the `4` token before `/` is applied, so the tree is `div(3, 4in)` and `combine` throws `unitExpr: cannot divide by a measure`. `'5 1/2in'` fails as a compound because the first term has no unit. In imperial measure, writing a fraction before the unit is the everyday way to type a length; the user means 0.75in. Only `(3/4)in` cannot be written either, since a parenthesis can't carry a unit, so the only way to type it is `0.75in` or `3in/4`. Nothing in `docs/unruled.md` rules on this.
- evidence: read
- severity: medium
- fix: packages/quantity/src/unitExpr.ts
- size: function
- cause: unit binds to the denominator token, not to a `n/d` literal
- confidence: likely

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 1 findings, files read: 7 -->
