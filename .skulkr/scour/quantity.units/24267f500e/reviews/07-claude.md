# Findings: quantity_4

## A blended ramp whose first stop starts at -Infinity colors every first-band value NaN
- where: packages/quantity/src/tones.ts:64 (toneAt)
- scenario: `toneAt({ blend: true, stops: [{ from: -Infinity, data: { color: '#000' } }, { from: 0, data: { color: '#fff' } }] }, -5)`. `min` is the first stop's `from`, so `bandBounds` gives `lo = -Infinity`, and `t = (at - lo) / (hi - lo)` is `Infinity / Infinity = NaN`; `Math.min(1, Math.max(0, NaN))` stays NaN, `t === 0` is false, and `mixOklab(a, b, NaN)` produces NaN channels, so `rgbaToHex` returns a garbage color. It should return the first stop's color (an unbounded band has no blend span), and the same holds for any finite value in that band.
- evidence: read
- severity: low
- size: line
- cause: unbounded band span not guarded before the lerp
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 1 findings, files read: 7 -->
