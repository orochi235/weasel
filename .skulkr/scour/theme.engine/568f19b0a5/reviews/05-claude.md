## generateTokens throws on a theme set without exactly one root instead of returning `ok: false`
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: definitions where two themes extend nothing (or every theme extends another) → `generateTokens` throws `themes/ needs exactly one theme that extends nothing`, while the same function reports two themes sharing a name, derive issues and missing tokens as `{ ok: false, problems }`. Its doc says the result is "the files, or every problem that stopped it", so a caller that only checks `ok` gets an uncaught throw for an ordinary authoring mistake (a second root theme added to `themes/`).
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/tokens.ts
- size: line
- cause: one refusal answered by throw, the others by a returned problem list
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

<!-- done: 1 findings, files read: 29 -->
