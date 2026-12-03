## A persisted scale edit whose factor count no longer matches the theme's steps throws during render
- where: packages/forge/src/shell/cssVars/themeScales.ts:118 (unsavedScales → scaleValues)
- scenario: a trial holds a `fg-css-vars-scales` edit for `font` (6 factors, persisted with the trial) and every step override. The theme's `font-size` scale is then saved with a step removed (5 steps). On the next load, all of the 5 remaining step tokens are still overridden, so `unsavedScales` calls `scaleValues`, and `generateScale` throws `A scale needs one factor per step`. `CssVarsPanel` calls it in a `useMemo` during render, so the CSS Vars panel crashes rather than dropping or ignoring the stale edit. `scaleValuesFor` (used by `editScale`) has the same unchecked call.
- evidence: read (packages/theme/src/engine/scales.ts:20 throws on a length mismatch; nothing in themeScales checks `edit.rule.factors.length` against `source.steps.length`)
- severity: low
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: function
- cause: persisted edit not validated against current scale shape
- confidence: likely

## A filter hides the scale editor of any group whose steps it partly matches
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:100 (TrialVarsPanel, `scales` memo)
- scenario: on the Theme tab, type `sm` (or a value such as `13px`) into the filter. `shown` keeps only `--wzl-font-size-sm`, so the map passed to `scalesFor` has no entry for the other font-size steps. Their amounts parse as NaN, and the `font` scale is left out. The base/rule editor for a scale disappears while the step it governs is still listed. The scale should come from the unfiltered token values (`tokens` plus overrides), not from what the filter lets through.
- evidence: read
- severity: low
- size: line
- cause: scales derived from filtered list
- confidence: likely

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

<!-- done: 2 findings, files read: 15 -->
