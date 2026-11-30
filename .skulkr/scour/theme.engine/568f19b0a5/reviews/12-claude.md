## `Resolved.expanded` reads `var(--wzl-a, fallback)` as a token named `a, fallback`, so a theme's change to `a` goes undetected
- where: packages/theme/src/engine/emit/css.ts:85 (Resolved.expanded)
- scenario: a pin or component literal such as `calc(var(--wzl-gap, 4px) * 2)` (deps.ts's `VAR_REF` treats `var(--wzl-…)` inside literals as real references, so they are supported). The replace regex `var\(--wzl-([^)]+)\)` captures `gap, 4px`, which no theme has, so both the default and a non-default theme expand it to the same `<unset gap, 4px>`. When the non-default theme changes `gap`, the token that embeds it compares equal in `differs` and is not redeclared under the theme's name, even though its computed value differs. It should capture only the name (`[\w-]+`), as `VAR_REF` does, and substitute the fallback only when the name is unset.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: regex captures past the name up to `)`
- confidence: likely

## `generateTokens` throws on some problems that should come back as `problems`
- where: packages/theme/src/engine/emit/tokens.ts:24 (generateTokens)
- scenario: a set with no root or two roots throws `themes/ needs exactly one theme that extends nothing`. A definition extending a name that is not in the set, or an `extends` cycle, throws from `mergeChain`/`derive` (merge.ts `fold`). Meanwhile two definitions with one name come back as `{ ok: false, problems }`, and the docstring promises "every problem that stopped it". A caller that handles the `ok: false` branch (the editor or the build script) gets an uncaught exception for these cases. They should be returned as problems.
- evidence: read
- severity: low
- size: function
- cause: the same kind of input error is answered two ways: thrown and returned
- confidence: sure

## A contrast rule on a ramp with empty `steps` reports `contrast-unmet` with `picked: undefined`
- where: packages/theme/src/engine/semantics.ts:205 (deriveOne, contrast branch)
- scenario: `ramps.x = { kind: 'lightness', steps: [], … }` passes `stepsProblem` (an empty list is accepted), so `ctx.ramps.x = []`. A semantic `{ ramp: 'x', contrast: { min: 4.5, against: ['surface'] } }` gets `last = -1`, `best.index = -1`, and pushes a `contrast-unmet` issue with `picked: steps[-1]` (undefined), even though `Issue` types `picked` as a string. `atStep(-1)` then adds a second issue, "no such step". It should report a single invalid "ramp has no steps", or `stepsProblem` should reject an empty list.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/steps.ts
- size: line
- cause: an empty step list is accepted and never guarded
- confidence: sure

## Files read
packages/theme/src/engine/axisIssues.ts
packages/theme/src/engine/bake.ts
packages/theme/src/engine/color/generate.ts
packages/theme/src/engine/color/hueNames.ts
packages/theme/src/engine/color/hueSearch.ts
packages/theme/src/engine/color/oklch.ts
packages/theme/src/engine/color/paletteStats.ts
packages/theme/src/engine/color/placement.ts
packages/theme/src/engine/definition.fixture.ts
packages/theme/src/engine/deps.ts
packages/theme/src/engine/derive.ts
packages/theme/src/engine/emit/css.ts
packages/theme/src/engine/emit/dtcg.ts
packages/theme/src/engine/emit/e.tokens.css
packages/theme/src/engine/emit/manifest.ts
packages/theme/src/engine/emit/themes.ts
packages/theme/src/engine/emit/tokens.ts
packages/theme/src/engine/entries.ts
packages/theme/src/engine/merge.ts
packages/theme/src/engine/pinValues.ts
packages/theme/src/engine/ramps.ts
packages/theme/src/engine/references.ts
packages/theme/src/engine/ruleShape.ts
packages/theme/src/engine/safeNames.ts
packages/theme/src/engine/scales.ts
packages/theme/src/engine/semantics.ts
packages/theme/src/engine/steps.ts
packages/theme/src/engine/tokenSink.ts
packages/theme/src/engine/types.ts

<!-- done: 3 findings, files read: 29 -->
