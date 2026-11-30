## `emitCss` misreads a `var(--wzl-x, fallback)` value, so a theme that changes `x` doesn't redeclare the token that reads it
- where: packages/theme/src/engine/emit/css.ts:86 (Resolved.expanded)
- scenario: the default theme pins `pad: "var(--wzl-gap, 4px)"` and theme `x` changes `gap`. The pattern `/var\(--wzl-([^)]+)\)/` captures `gap, 4px` as the name. `token('gap, 4px')` is undefined, so both themes expand `pad` to the same `<unset gap, 4px>` string, and `differs` (around line 175) never counts `pad` as changed. `pad` is then declared only at `:root`, where the browser computes it from the default's `gap`, and `[data-wzl-theme='x']` inherits that stale value. Expected: the substitution should stop at the name (`[\w-]+`), as deps.ts's `VAR_REF` does. Then `pad` expands differently in the two themes and gets redeclared under `x`. Nested fallbacks (`var(--wzl-a, var(--wzl-b))`) are misparsed the same way.
- evidence: read
- severity: medium
- size: line
- cause: regex captures past the name up to `)`
- confidence: likely

## `bake` gives zero tokens when any axis has no values yet, which happens in the editor while an axis is being added
- where: packages/theme/src/engine/bake.ts:45 (table), bake.ts bakeOver `selections`
- scenario: the editor bakes mid-edit, which the `BakedTheme` doc says is supported, after the user adds an axis `{ default: '', values: {} }`. `enumerateAxisChoices` returns `[]` for that axis, so `table` derives nothing, `produced` is empty, and `tokens` is `{}`: the whole theme bakes to nothing and the preview goes blank. `derive(def, {})` would still give every token, and generateTokens answers the same "no selections" case by deriving once at `{}` (tokens.ts:32). The same input gets two different answers.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/bake.ts
- size: function
- cause: enumerating no selections is not treated as one default selection
- confidence: likely

## `generateTokens` throws on bad input it is documented to return as `problems`
- where: packages/theme/src/engine/emit/tokens.ts:26 (generateTokens)
- scenario: two root themes, no root, or a theme whose `extends` names a missing theme or forms a cycle. The first two hit the explicit `throw` at line 26; the others throw from `mergeChain` at line 30 ("which is not defined" / "extends cycle"). The doc and return type promise `{ ok: false, problems }` with "every problem that stopped it", and a repeated name is already returned that way. Callers that branch on `ok` get an exception instead of a problem list.
- evidence: read
- severity: low
- size: function
- cause: some structural checks throw instead of collecting problems
- confidence: sure

## `axisDependencies` treats `var(--wzl-…)` and `{name}` text inside descriptions as references
- where: packages/theme/src/engine/deps.ts:32 (scan)
- scenario: a semantic, pin or component description such as `"drawn over var(--wzl-surface)"`. `scan` walks every field, `description` included (and a ramp's `describe` record via `scan(ramp, n)`), so it adds an edge to `surface`. The token is then reported as depending on `surface`'s axes and emitted in every axis block, and `rampsOf` can pull in ramps it never reads. `derive` never reads descriptions as values (derive.ts:15: "Descriptions are text and are never settled"), so `deps` and `derive` give different answers.
- evidence: read
- severity: low
- size: function
- cause: scan doesn't skip description fields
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

<!-- done: 4 findings, files read: 29 -->
