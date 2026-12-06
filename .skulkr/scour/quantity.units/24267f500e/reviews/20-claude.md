## parseUnitExpr cannot read an imperial fraction: `1/2in` throws, `3 1/2in` throws
- where: packages/quantity/src/unitExpr.ts:149 (parseUnitExpr, primary/product) and :201 (combine 'div')
- scenario: `resolveUnitExpr('1/2in', { unitSystem: IMPERIAL_INCHES })` parses as `1 / (2in)` (the literal binds the unit tighter than `/`), and `combine` throws "cannot divide by a measure". `3 1/2in` and `5ft 3 1/2in` fail in `primary` because the bare `1` breaks the compound run ("not a complete expression"). These are the ordinary way an imperial length is written; they should read as 0.5in, 3.5in and 63.5in.
- evidence: read (traced tokens `1`, `/`, `2in` through product → unary → primary → literal; then resolveNode → combine('div', scalar, measure))
- severity: medium
- size: design
- cause: no fraction literal; `/` over a unit-tagged literal always means division
- confidence: sure

## resolveScoped and formatScoped add a scope's offset to sizes, though scopesOf says they take values that size a node
- where: packages/quantity/src/scope.ts:57 (resolveScoped), :62 (formatScoped), :82 (scopesOf doc)
- scenario: a scope with `scale: { factor: 25.4, offset: 100 }` (its origin placed 100 units into the parent). `resolveScoped({ value: 2, unit: 'mm' }, scopes)` for a node's width goes through `toRoot`, giving `2*25.4 + 100` instead of `50.8`; `formatScoped` of a width subtracts the offset back the other way. `scopesOf`'s doc names "a value that positions or sizes `id`" as what `resolveScoped` takes, and `scaleBar` already measures lengths by factors alone (`lengthInRoot`) because "a length has no offset", so the module answers "does a length carry the offset" two ways and offers no length path.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/quantity/src/scaleBar.ts (share one factors-only conversion)
- size: function
- cause: point conversion used for lengths
- confidence: likely

## parseUnitExpr reads a decimal comma as a unit named `,`
- where: packages/quantity/src/unitExpr.ts:27 (TOKEN), :43 (tokenize)
- scenario: `resolveUnitExpr('1,5cm', { unitSystem: METRIC_MM })` — the number pattern takes `1`, the unit class (which excludes only whitespace, digits, `.` and operators) takes `,`, then `5cm` joins as a compound term; resolving throws "unknown unit ','". Text typed in de-DE, fr-FR and most of Europe uses the comma, and the rest of quantity parses through the locale (`parseNumberIn`); the expression parser has no locale and reports a misleading unit error instead.
- evidence: read
- severity: low
- size: function
- cause: tokenizer hard-codes `.` as the decimal mark
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 3 findings, files read: 7 -->
