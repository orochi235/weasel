## A save writes an override the frame refused, so the theme gets a value the trial never showed and that can break `tokens.css`
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:69 (editsIn)
- scenario: Paste `#ff0000;` (with the semicolon, as copied from a stylesheet) into `--wzl-gray-50`. The frame's `createOverrides` drops it because `isSafeOverride` rejects any `;`, `{` or `}`, so the story keeps showing the theme's gray. The panel marks the token overridden and offers "Save to theme", and the save writes `"value": "#ff0000;"` into `weasel.json`. `cssValue` emits that text raw and `themes.ts` carries it as the token's value, so everything that parses the color fails. A half-typed `rgb(1, 2, 3` is saved too (each keystroke is a commit), and its open parenthesis swallows the declarations after it in the generated `tokens.css`. A typed `{accent}` shows nothing in the trial and is saved as an alias. The save should leave out, or refuse with a reason, any value the trial does not take; `editsIn` filters only empty values.
- evidence: read (`editsIn` and `isUnset`; `packages/forge/src/frame/safeOverride.ts:5`; `packages/forge/src/frame/cssVars.ts:105-115`; `packages/theme/src/engine/emit/css.ts:21,358`; `scripts/theme-store.ts` does not check values)
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/overrides.ts
- size: function
- cause: the frame and the save answer "is this override in force" differently
- confidence: sure

## A saved font stack, curve, weight or number is written as raw text instead of the shape the definition stores
- where: packages/forge/src/shell/cssVars/saveTokens.ts:154 (writeEdit; also `literal` at line 72)
- scenario: Edit `--wzl-ease-out-back` to `cubic-bezier(0.3, 1.5, 0.6, 1)`, or `--wzl-font-ui` to `Inter, sans-serif`, and save. The pin's array `[0.34, 1.56, 0.64, 1]` or font list becomes one string with `type: "cubicBezier"` or `"fontFamily"` still beside it. Likewise `--wzl-leading` 1.4 becomes `"1.5"` and `--wzl-font-weight-bold` 400 becomes `"500"`. `parseTokenValue` exists to put edited text "back in the shape a definition stores", and the theme editor uses it (plus a number conversion) on the same file. After a panel save, the definition, `THEME_SOURCES`, and a `toDtcg` export (which writes `$value` as is) hold strings where the type calls for an array or a number.
- evidence: read (`packages/theme/src/model/dtcg/value.ts:82-101`; `apps/theme-editor/src/theme/model.ts:143-146`; `packages/theme/src/engine/emit/dtcg.ts:82`; pins in `packages/theme/themes/weasel.json`)
- severity: medium
- size: function
- cause: edited text is stored without parsing it for the token's type
- confidence: sure

## Under a theme other than weasel, a token the frame has not reported shows weasel's value as if it were the trial's
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:18 (useThemeTokens)
- scenario: Set the Theme global to win9x and open CSS Vars. Every listed token that the frame does not report, because no stylesheet or inline style references it with `var()` or because the first report has not arrived, is resolved from `weaselTheme`. The panel then shows weasel's radius, color or font size for a win9x trial, and until the report arrives `scalesFor` fits the scale's base and rule to weasel's steps. The hook's doc promises "what the theme gives it under the trial's globals". The panel knows `themeName` but passes only `globals`, and `ShellConfig.trialTheme` returns a name with no way to reach the theme's values.
- evidence: read (`CssVarsPanel.tsx` calls `useThemeTokens(globals, frame.vars)`; `packages/forge/src/frame/cssVars.ts:28,38` reports only referenced names; `apps/forge/themes.ts:8-13` offers four themes)
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/config.ts
- size: design
- cause: fallback values hard-wired to the weasel theme
- confidence: sure

## After a save, a token the frame does not report goes back to its old value in the panel
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:19 (useThemeTokens)
- scenario: Edit a theme token that no stylesheet in the frame references and press Save to theme. The save clears the override, and the row falls back to `resolveTheme(weaselTheme, …)`, the module as this page loaded it, so it shows the value from before the edit beside "Saved to themes/weasel.json." `useTrialTheme` handles the same situation by reading the definition the page last wrote (`noteGenerated`), so the scale's base shows the saved value while the token rows do not. They should agree until the page reloads.
- evidence: read (`trialTheme.ts:29-34,54` against `useThemeTokens.ts:18-26`; `useThemeSave.ts` calls `noteGenerated` and then settles the overrides away)
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: token fallback ignores the definition the page saved
- confidence: likely

## Edits a save cannot place are left out without a word, and the notice still says they were saved
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:168 (useThemeSave, `unsavable`; `editsIn` at line 71)
- scenario: The Theme tab lists the manifest's hook tokens, such as `--wzl-bevel-raised`, which the definition does not hold, so `canSave` is false for them. Edit only that token on weasel: no Save button appears and nothing says why, because `unsavable` is true only when the theme has no definition at all. Edit it together with `--wzl-gray-50` and save: the notice reads "Saved to themes/weasel.json." while the bevel edit was dropped from the save and stays an override. `SaveRow` is documented as showing the button "or why it cannot be"; it should say which edits have no place in the theme.
- evidence: read (`editsIn` returns `[]` when `canSave` fails, with no record of it; `writeEdit` throws "defines no token"; `packages/theme/src/generated/manifest.ts:222-223` lists `hook: true` tokens; `SaveRow` in `CssVarsPanel.tsx`)
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: a refused edit's reason is discarded
- confidence: sure

## A save that fails after another trial is focused reports its failure nowhere
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:134 (useThemeSave)
- scenario: Press Save to theme in trial A, then focus trial B before the dev server answers. `TrialVarsPanel` is keyed by trial, so A's panel unmounts, and its `notice` state goes with it. If the answer is a conflict, a refusal, or "Saved … but the tokens were not regenerated", `setNotice` runs on an unmounted component. Coming back to A shows the edits still pending with no message, though in the last case the file on disk has already changed. The panel deliberately lets a save finish on the trial it was made from (`settle` works after the unmount), so its outcome should be kept with that trial too.
- evidence: read (`CssVarsPanel.tsx` `key={useTrialId()}`; `notice` and `saving` are plain `useState` in `useThemeSave`; `varsHistory.ts` `settle` handles the unmounted case)
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: save outcome held in state that unmounts with the panel
- confidence: sure

## A save that lands from another trial leaves the focused trial's panel on the old definition
- where: packages/forge/src/shell/cssVars/trialTheme.ts:54 (useTrialTheme)
- scenario: Edit the font base in trial A, press Save, and focus trial B while the save is in flight. When it lands, `noteGenerated` writes the module-level `generated` map and nothing tells B's mounted panel. `useTrialTheme` reads that map during render with no subscription, so B keeps showing the old font base, and its `theme.definition` stays the old one, until something unrelated renders the panel again.
- evidence: read (`generated` is a plain `Map`; `noteGenerated` has no emitter; A's `setNotice` and `settle` update only A)
- severity: low
- fix: packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: module state read in render without a subscription
- confidence: likely

## A list written out in the definition counts as derived, so an edit pins over it or splits it by axis instead of replacing it
- where: packages/forge/src/shell/cssVars/saveTokens.ts:17 (derived)
- scenario: `TokenValue` allows a list, and `derived` returns true for any value that is neither a string nor a number. For `components: { 'panel-title-font': { value: ['Oswald', 'sans-serif'], type: 'fontFamily' } }`, an edit leaves the component as it was and adds a bare string pin over it, where the same component holding a string is replaced in place. For a list pin over a token whose rule underneath varies by mode, the edit turns the pin into `{ by: 'mode', dark: <new>, light: <old list> }`, so light mode keeps the old value; a string pin there is replaced for both modes. `applyTokenEdits` documents that a value the definition writes out is replaced. Only a list holding a `{reference}` is derived.
- evidence: read (`derived`, `writtenSlot`, `pinOver`, `dependentAxes`; `packages/theme/src/model/dtcg/types.ts:19`)
- severity: low
- size: line
- cause: list values missing from the written-out test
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

<!-- done: 8 findings, files read: 18 -->
