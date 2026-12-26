## Saving a token writes its CSS text, so a number, a font stack or an ease loses its shape in the definition
- where: packages/forge/src/shell/cssVars/saveTokens.ts:153 (writeEdit; also `literal`, line 63)
- scenario: edit `--wzl-z-toast` from 1100 to 1150 and save: `pins.z-toast.value` goes from the number `1100` to the string `"1150"`. Edit `--wzl-ease-out-back` or `--wzl-font-body`: the pin's `[0.34, 1.56, 0.64, 1]` or list of families becomes the string `"cubic-bezier(…)"` / `"Inter, system-ui, …"`, still typed `cubicBezier` / `fontFamily`. The definition should keep a number a number and a list a list. The theme editor saves the same edits to the same file that way (`tokenValueFromText` in apps/theme-editor/src/theme/model.ts, "`4` edited to `8` stays a number, not `'8'`"), and `parseTokenValue` in `@weasel-js/theme` exists to do it. A DTCG export of the saved theme then carries strings for number, cubicBezier and fontFamily values.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: function
- cause: CSS text stored without parsing it back to the token's type
- confidence: sure

## An override the frame refuses to apply is still saved into the theme
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:65 (editsIn); `canSave` at packages/forge/src/shell/cssVars/saveTokens.ts:176 never sees the value
- scenario: type `red;` or `#fff }` in a color token's field. The frame's `isSafeOverride` rejects any value holding `{`, `}` or `;`, so the trial goes on showing the theme's value. The panel still offers Save, because `editsIn` drops only blank values and `canSave` tests the edit with `''`. The save writes the text into `themes/weasel.json`. `pinProblem` checks only that the value is a string and `cssValue` emits it raw, so `tokens.css` gets a declaration that closes early or closes its rule. Typing `{accent}` is likewise ignored by the trial but saved as an alias. A save should write only what the trial shows, as it already does for an emptied field.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/saveTokens.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: frame and save answer "is this override in force" differently
- confidence: likely

## A theme token the frame has not reported always shows the built weasel theme's value, whatever theme the trial shows or a save has since written
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:17 (useThemeTokens)
- scenario: the fallback for an unreported token is `resolveTheme(weaselTheme, selection)`. The frame reports only properties some stylesheet or inline style reads with `var()`, and none until it first reports. (1) With a trial on another theme (`themeName` from `trialTheme`), every unreported token shows weasel's value rather than that theme's, and `scalesFor` reads the scale's base and rule back from those wrong amounts. (2) After saving an edit to an unreported token, its override is cleared and the row goes back to the old value, though the file and `noteGenerated` hold the new one. `useTrialTheme` does read the generated definition, so a saved scale shows its new base above steps at their old values. The fallback should come from the theme the trial shows, as last written.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: hard-coded `weaselTheme` instead of the trial's theme
- confidence: likely

## Resetting one step of an edited scale makes a save pin every other step
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:66 (editsIn), with `unsavedScales` at packages/forge/src/shell/cssVars/themeScales.ts:165
- scenario: change the font scale's base, which overrides all six steps, then reset `--wzl-font-size-xs` and save. `unsavedScales` leaves the scale out because one step has no override. `generated` is then empty, so the other five steps fall through to `tokens` and are written as five `pins.font-size-*`, though nobody edited them by hand. The seed and scale are unchanged, and those steps no longer follow the scale at that density, so later base edits in the definition do nothing to them. `unsavedScales` says such a scale "is not saved" and `ThemeEdits.tokens` is documented as tokens "edited by hand". The ruling in docs/unruled.md (scour fix 1273, D21) rejected writing generated values as pins because it detaches the step for good. Emptying one step's value does the same.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/themeScales.ts
- size: function
- cause: steps of an unsaved scale treated as hand edits
- confidence: sure

## One scale edit that cannot be saved blocks every other edit, while Save is still offered
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:78 (applyEdits), with `editsIn` at line 61
- scenario: switch the font scale's rule to `ratio`, which a save always refuses because its base differs by density, and also edit `--wzl-danger-base`. `editsIn` filters tokens through `canSave` but takes every scale unchecked, so `pending` is true and Save shows. `applyScaleEdits` fails, `applyEdits` returns that failure, and the color is never written, on every try, until the scale edit is undone. The same happens to a scale edit when a density global holds a value the theme's axis does not offer. The doc on `useThemeSave` says an override whose branch the globals do not pick "stays the trial's own", which holds for tokens but not scales, and `pending` is documented as whether any edit has a place to be saved to.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/saveScales.ts
- size: function
- cause: savability checked per token but not per scale
- confidence: sure

## Files read
packages/forge/src/shell/cssVars/CssVarsPanel.tsx
packages/forge/src/shell/cssVars/SectionJump.tsx
packages/forge/src/shell/cssVars/changedOverrides.ts
packages/forge/src/shell/cssVars/cssVars.css
packages/forge/src/shell/cssVars/cssVarsChrome.ts
packages/forge/src/shell/cssVars/overrides.ts
packages/forge/src/shell/cssVars/reveal.ts
packages/forge/src/shell/cssVars/saveScales.ts
packages/forge/src/shell/cssVars/saveTokens.ts
packages/forge/src/shell/cssVars/themeScales.ts
packages/forge/src/shell/cssVars/trialTheme.ts
packages/forge/src/shell/cssVars/useListedTokens.ts
packages/forge/src/shell/cssVars/useStoryTokens.ts
packages/forge/src/shell/cssVars/useThemeSave.ts
packages/forge/src/shell/cssVars/useThemeTokens.ts
packages/forge/src/shell/cssVars/useTrialSelection.ts
packages/forge/src/shell/cssVars/useVarsEdits.ts
packages/forge/src/shell/cssVars/varsHistory.ts

<!-- done: 5 findings, files read: 18 -->
