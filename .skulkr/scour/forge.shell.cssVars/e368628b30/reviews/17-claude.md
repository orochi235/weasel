## A save writes override values the trial's frame refuses, so an unclosed or `;`/`}` value goes into the theme and its stylesheet
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:69 (editsIn)
- scenario: In the Theme tab, type `rgb(1, 2` (half-typed), `red;` (pasted with its semicolon) or `red; }` over a color such as `--wzl-surface`, then press Save to theme. The frame drops the value: `createOverrides` in `frame/cssVars.ts` skips what `isSafeOverride` rejects (`[{};]`) and what the CSSOM does not keep. So the story goes on showing the theme's value. `editsIn` leaves out only `isUnset` values, so Save is offered, writes the string into `themes/weasel.json`, and clears the override. Nothing in the store checks the text (`pinProblem` asks only for a string), and `emitCss` writes `--wzl-surface: rgb(1, 2;` or `red; };`. That swallows the declarations after it, or closes the rule, for every consumer of tokens.css. A typed `{gray-100}` is likewise ignored by the frame but saved as an alias to that token. A save should write only what the trial shows, as `isUnset` already does for an emptied field, or refuse and say why.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/overrides.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: the save and the frame apply different tests for whether an override is in force
- confidence: sure

## A saved token's text replaces a list or number value with a raw string instead of the shape a definition stores
- where: packages/forge/src/shell/cssVars/saveTokens.ts:142 (writeEdit; also `literal` at saveTokens.ts:66)
- scenario: Edit `--wzl-font-body` to `Inter, sans-serif`, `--wzl-ease-in-cubic` to `cubic-bezier(0.3, 0, 0.6, 0)`, or `--wzl-leading` to `1.5`, and save. `weasel.json` held a family list, a four-number list, and the number `1.4`. The save writes one string in place of each, with `type` still `fontFamily`, `cubicBezier`, or `number`. The theme package exports `parseTokenValue` to turn edited text back into the shape a definition stores, and the theme editor's save uses it, plus `asNumber` for numbers (`apps/theme-editor/src/theme/model.ts:143-146`). The same edit therefore gives two different definitions depending on which editor saved it. The emitted CSS text is the same; the definition's value has lost its structure for anything that reads it as a list or a number.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: function
- cause: edited CSS text stored without parseTokenValue
- confidence: sure

## Switching a scale's rule away and back, then saving, changes the steps of densities the trial never showed
- where: packages/forge/src/shell/cssVars/saveScales.ts:180 (applyScaleEdits)
- scenario: At comfortable density, set the font scale's rule to `ratio`, then back to `each`, and save. The way back refits the factors to the rounded px on screen (`refitScale`), so 0.85 becomes about 0.8667 (13px / 15). The definition's kind is `factors` again, so the refusal for a base that differs by axis is skipped, and the refitted factors overwrite the plain list every density shares. Roomy's `sm` step then goes from round(18 × 0.85) = 15px to round(18 × 0.8667) = 16px, unshown and unmentioned. The function's comment says every other axis value keeps its own, and the refusal a few lines above exists to stop one density's rule edit from changing the others. Any factor, ratio, or step edit to a scale whose base branches by axis takes the same path.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/saveScales.ts
- size: function
- cause: the check for a base that branches by axis runs only when the rule's kind changes
- confidence: likely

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

<!-- done: 3 findings, files read: 18 -->
