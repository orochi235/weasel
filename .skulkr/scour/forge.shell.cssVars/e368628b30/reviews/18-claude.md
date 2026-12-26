# Findings: forge.shell.cssVars

## A saved token edit is written as raw CSS text, so font stacks, easings and numbers lose the shape a definition stores
- where: packages/forge/src/shell/cssVars/saveTokens.ts:159 (writeEdit; also `literal`, line 73)
- scenario: in the CSS Vars panel edit `--wzl-font-ui` to `Oswald, Arial Narrow, sans-serif`, `--wzl-ease-out-cubic` to `cubic-bezier(0.2, 1, 0.68, 1)`, or `--wzl-z-modal` from 1000 to 1001, then Save to theme. The file gets `"value": "Oswald, Arial Narrow, sans-serif"`, `"value": "cubic-bezier(0.2, 1, 0.68, 1)"`, `"value": "1001"` where it held a list of families, a list of four numbers and a number. A `fontFamily` string is one family in DTCG, so `toDtcg` then exports a single font named by the whole stack, a string for a `cubicBezier`, and a string for a `number`. The theme editor, writing the same file, converts with `tokenValueFromText` / `parseTokenValue` ("text a person edited, back in the shape a definition stores"), so the two editors store one edit two ways. The text is not trimmed either: `10px ` is saved with its space.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: function
- cause: edited CSS text stored without parseTokenValue or number conversion
- confidence: sure

## Save writes an override the trial refused or that is only half typed, which can break the generated tokens.css
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:69 (editsIn)
- scenario: every keystroke in a text field commits an override. With `--wzl-stance-aside-surface` at `rgb(1, 2` or `--wzl-disabled-filter` at `grayscale(1` or `red; }`, the user presses Save to theme. The frame's `createOverrides` never declares a value holding `{`, `}` or `;` (`isSafeOverride`), so for those the trial shows the theme's own value. `editsIn` skips only empty values and `canSave` tests the token with `''`, so the text goes into the definition. The store's derive accepts any string, and `emitCss` writes `--wzl-x: rgb(1, 2;` or `--wzl-x: red; };` into tokens.css: an open parenthesis swallows the declarations after it, and a brace closes the rule early. The trial's override is then cleared as saved.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/overrides.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: the save does not check the value the way the frame does, nor that it is one balanced CSS value
- confidence: sure

## Under any theme but weasel, the Theme tab shows weasel's values for every token the frame does not report
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:18 (useThemeTokens)
- scenario: a trial with the Theme global on `win9x`, `platinum` or `interstellar`. A frame reports only the custom properties its document references with `var()`, so a token no loaded stylesheet reads is never in `vars`. For each of those the hook falls back to `resolveTheme(weaselTheme, selection)`, whatever theme the trial shows, and the panel lists weasel's value as the trial's for as long as the trial is open. It should be the value the trial's theme gives, which is what the hook's own comment says. `scalesFor` reads the same list, so where only some steps of a scale are reported it fits a base and rule to a mix of two themes, and editing the base regenerates every step from that. `CssVarsPanel` has `themeName` and does not pass it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/config.ts
- size: design
- cause: fallback theme hard-coded to weaselTheme; the shell config names a trial's theme but gives no way to resolve it
- confidence: sure

## A `mode` global the theme does not offer is taken as the OS scheme, so a save writes into a mode the trial is not known to show
- where: packages/forge/src/shell/cssVars/useTrialSelection.ts:16 (useTrialSelection)
- scenario: a workshop whose `mode` global offers `sepia` or `oled` beside light and dark, with the trial on `sepia`. `selectionFor` leaves the axis out, as its comment says it must, because which value it resolved to is not known. The hook then resolves `'auto'` for anything that is not a preference and puts `{ mode: osMode }` back in. The panel shows the OS mode's values, and editing `--wzl-surface` and saving writes the `dark` or `light` branch, according to the OS, instead of being held back as "which mode this trial shows is not known". Only a real preference (`auto`) should follow the OS.
- evidence: read
- severity: low
- size: line
- cause: osMode is merged in without checking that the global is a color-mode preference
- confidence: sure

## A scale edit the definition cannot take is offered for saving, and blocks every token edit saved with it
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:66 (editsIn)
- scenario: click `ratio` on the font scale, and also change `--wzl-danger`. Token edits with no place in the definition are screened out by `canSave`, but scale edits from `unsavedScales` are not screened, so `pending` is true though the font scale's rule change is always refused (its base differs by density). Save fails with "Cannot save: scales.font-size has a base for each density…", `applyEdits` returns before the token edits, and `--wzl-danger` cannot be saved until the scale edit is undone. With only the scale edit, the button is offered and can never succeed. `ThemeSave.pending` is documented as whether any edit has a place in the definition, and the hook's comment says an edit without one stays the trial's own while the rest are saved.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/saveScales.ts
- size: function
- cause: canSave has no counterpart for scale edits, and applyScaleEdits is all or nothing
- confidence: sure

## A list value the definition writes out counts as derived, so an edit pins over it or splits it by axis
- where: packages/forge/src/shell/cssVars/saveTokens.ts:17 (derived)
- scenario: a definition with a component `"font-x": { "value": ["Inter", "sans-serif"], "type": "fontFamily" }`, a value the types accept. `derived` returns true for any value that is neither a string nor a number, so `writtenSlot` gives null and the edit is saved as a new pin over the component, leaving the old list in place, where the same component holding a string is replaced in place. A pin holding a list over a token whose own derivation varies by mode is rewritten as `{ by: 'mode', … }` with only the shown mode changed, where a string pin there changes for every mode. `applyTokenEdits` says a value the definition writes out is replaced in the branch the selection reads. Only a list holding a reference is derived.
- evidence: read
- severity: low
- size: line
- cause: list literals fall through to the "not a number" test
- confidence: sure

## A save's notice outlives what it was about
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:131 (useThemeSave)
- scenario: a save fails with "Cannot save: scales.font-size has a base for each density…"; the user undoes that scale edit. Nothing clears `notice` except the next save, and with nothing left to save there is no Save button, so the error stays in the panel for as long as the trial is focused, about an edit that no longer exists. Likewise "Saved to themes/weasel.json." stays beside an active Save button after a further unsaved edit, and beside "This theme has no file to save to." once the trial moves to another theme.
- evidence: read
- severity: low
- size: function
- cause: notice is not tied to the state or theme it was reported for
- confidence: sure

## Files read

- packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- packages/forge/src/shell/cssVars/SectionJump.tsx
- packages/forge/src/shell/cssVars/changedOverrides.ts
- packages/forge/src/shell/cssVars/cssVars.css
- packages/forge/src/shell/cssVars/cssVarsChrome.ts
- packages/forge/src/shell/cssVars/overrides.ts
- packages/forge/src/shell/cssVars/reveal.ts
- packages/forge/src/shell/cssVars/saveScales.ts
- packages/forge/src/shell/cssVars/saveTokens.ts
- packages/forge/src/shell/cssVars/themeScales.ts
- packages/forge/src/shell/cssVars/trialTheme.ts
- packages/forge/src/shell/cssVars/useListedTokens.ts
- packages/forge/src/shell/cssVars/useStoryTokens.ts
- packages/forge/src/shell/cssVars/useThemeSave.ts
- packages/forge/src/shell/cssVars/useThemeTokens.ts
- packages/forge/src/shell/cssVars/useTrialSelection.ts
- packages/forge/src/shell/cssVars/useVarsEdits.ts
- packages/forge/src/shell/cssVars/varsHistory.ts

<!-- done: 7 findings, files read: 18 -->
