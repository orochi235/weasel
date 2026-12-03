## A revealed token drawn as a scale step number field is never found, so the reveal stays pending forever
- where: packages/forge/src/shell/cssVars/reveal.ts:66 (useRevealToken, layout effect)
- scenario: a lens's Token readout reveals a scale step whose scale TokenPanel draws with `ScaleStep` rather than the slider (mixed units, or any step at 0 — `Scale.tsx:259`). `ScaleStep`'s only labeled element is `aria-label="${token.name} value"` (`packages/ui/src/components/TokenPanel/Scale.tsx:301`), so `querySelector('[aria-label="--wzl-x"]')` finds nothing; the effect returns before `pending = null` and `asked.current = null`. The token is never marked or scrolled to, and `pending` stays set for the page's life: every later `subscribeReveal` (each time the frame re-reports vars and the subscribe effect reruns, each remount of the panel or of `CssVarsChrome`) calls `show` again — switching the tab back, clearing the filter, unfolding the section the user folded — and `CssVarsChrome` turns the panel back on at each mount. Should mark the step (or at least spend the reveal once the row is drawn and not found).
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: target lookup by exact aria-label that one row shape doesn't carry; no give-up path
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

<!-- done: 1 findings, files read: 15 -->
