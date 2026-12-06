# Findings: quantity_4

## snapToStep returns NaN for any value when `origin` is an infinite bound
- where: packages/quantity/src/spin.ts:29 (snapToStep), packages/quantity/src/spin.ts:42 (stepsFrom)
- scenario: `snapToStep(3.2, 1, -Infinity)`. A caller passes its `min` as the origin, and `min` is `-Infinity` for a range open at the bottom. `stepsFrom` computes `Math.round(origin * scale)` = `-Infinity`, so the step count is `Infinity`, and `Infinity * step + -Infinity` is NaN. The function returns NaN where it should snap from 0, or not snap. Callers passing a raw `min` as the origin: `InlineRange.tsx:47`, `CurveField.tsx:82`, `sliderScale.ts:57`. Only `ui-input/src/slider.ts:96` guards it, falling back to a finite end or 0 itself, so the same decision has two answers.
- evidence: read
- severity: low
- fix: packages/quantity/src/spin.ts (and drop the duplicate guard in packages/ui-input/src/slider.ts:96)
- size: line
- cause: non-finite origin not guarded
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
