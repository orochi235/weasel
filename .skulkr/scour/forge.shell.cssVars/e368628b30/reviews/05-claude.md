# forge.shell.cssVars findings

## A filter that hides any step of a scale removes that scale's editor
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:101 (TrialVarsPanel, `scales` memo)
- scenario: on the Theme tab, type `font-size-md` (or `space-3`, or `14px`) in the filter. `scalesFor` is fed `new Map(shown.map(...))`, and `shown` is already filtered by the query, so every scale step the filter hides reads as `NaN` in `scalesFor` (`themeScales.ts:93-94`, `amounts.some(Number.isNaN) → continue`). The font-size / space scale control vanishes from the group even though the matching step rows are still listed. The scale should be computed from the unfiltered tokens (`tokens` with overrides applied); only the row list should be filtered. The same filtering also makes the memo useless, since `shown` is a fresh array on every render.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: scale input taken after the query filter
- confidence: sure

## Files read
packages/forge/src/shell/cssVars/CssVarsPanel.tsx
packages/forge/src/shell/cssVars/SectionJump.tsx
packages/forge/src/shell/cssVars/cssVars.css
packages/forge/src/shell/cssVars/cssVarsChrome.ts
packages/forge/src/shell/cssVars/overrides.ts
packages/forge/src/shell/cssVars/reveal.ts
packages/forge/src/shell/cssVars/saveScales.ts
packages/forge/src/shell/cssVars/saveTokens.ts
packages/forge/src/shell/cssVars/themeScales.ts
packages/forge/src/shell/cssVars/useStoryTokens.ts
packages/forge/src/shell/cssVars/useThemeSave.ts
packages/forge/src/shell/cssVars/useThemeTokens.ts
packages/forge/src/shell/cssVars/useTrialSelection.ts
packages/forge/src/shell/cssVars/useVarsEdits.ts
packages/forge/src/shell/cssVars/varsHistory.ts

<!-- done: 1 findings, files read: 15 -->
