## A reveal of a scale step drawn as a number field never lands, so the reveal stays pending and keeps re-running `show`
- where: packages/forge/src/shell/cssVars/reveal.ts:66 (useRevealToken, layout effect)
- scenario: the theme's `space` scale has one step overridden to `0px`, or one step hand-typed as `1rem` (mixed units). TokenPanel's `Scale` then draws its steps with `ScaleStep` (packages/ui/src/components/TokenPanel/Scale.tsx:259 and :301), whose only labeled element is `aria-label="--wzl-space-3 value"`. A lens reveals `--wzl-space-3`. The layout effect queries `[aria-label="--wzl-space-3"]`, finds nothing and returns. Because nothing was marked, `asked` and the module-level `pending` are never cleared. From then on, every resubscribe (each time `byTab` changes, meaning every frame `vars` report) calls `fn(pending)`, so `show` forces the tab back to Theme, clears a filter that doesn't match, and unfolds the category again. `CssVarsChrome` also reopens the panel on every mount. Expected: mark the step's field, or at least spend the reveal once the row is known to be drawn.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: the selector misses the `"<name> value"` label on the ScaleStep fallback
- confidence: likely

## Scale controls are computed from the filtered rows, so a filter that hides one step of a scale drops its scale editor
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:96 (TrialVarsPanel, `scales` memo)
- scenario: on the Theme tab the filter is `font-size-sm`, or a value such as `12px` that matches only some steps. `scalesFor` gets a map built from `shown` (the filtered list). A step that is filtered out reads as `NaN`, and `scalesFor` skips any scale with a `NaN` step (themeScales.ts:94), so the font-size group loses its base/rule controls (`generator` is undefined) even though some of its rows are still on screen. The rule controls also come and go as the reader types. Expected: compute scales from the unfiltered, override-applied `tokens`, so a scale's generator doesn't depend on which rows the filter matches.
- evidence: read
- severity: low
- size: line
- cause: filtered list fed into scale reconstruction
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
