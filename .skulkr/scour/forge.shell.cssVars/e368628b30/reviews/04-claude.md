# forge.shell.cssVars findings

## Saving with the panel's value field emptied writes an empty-string override and pins `""` into the theme
- where: packages/forge/src/shell/cssVars/useVarsEdits.ts:42 (write)
- scenario: select a token's value text (TokenControl's `Input`, `onChange={set}` per keystroke) and delete it before typing the new one → `write(name, '')` stores `''` as an override (not `null`), the frame gets `--wzl-x: ;` (guaranteed-invalid, so the story loses the token's value), the scale for that group drops out of `scalesFor` (`parseFloat('')` is NaN), and `useThemeSave` counts it as saveable (`canSave` is checked with `''` itself), so pressing Save to theme pins `""` into `themes/weasel.json`. An emptied field (placeholder "unset") should drop the override, or at least not be saveable.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: line
- cause: empty string treated as a value
- confidence: likely

## A save whose tokens were not regenerated clears the trial's overrides and blocks every later save in the page
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:93 (save)
- scenario: save succeeds on disk but `result.regenerated` is false with problems → `history.reset` still drops the saved overrides, so the frame falls back to the old generated tokens and the edit vanishes from view; and since `generated/themes.ts` was not rewritten, `THEME_SOURCES[THEME_NAME]` keeps the pre-save definition, so the next Save compares it with the file this page just wrote and refuses with "has changed since this page loaded" though nothing else touched it. The overrides should stay (or the stale check should accept the definition this page last put) when regeneration failed.
- evidence: read
- severity: medium
- size: function
- cause: success path taken for a partial save; stale check against module-load snapshot
- confidence: likely

## Every failure in save is reported as the dev server not answering
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:118 (save)
- scenario: `api.get` rejecting with an HTTP error (theme missing, 500), `applyScaleEdits` rethrowing a non-`EditError` (e.g. a `TypeError` from an unexpected definition shape), or `history.reset` throwing all land in the one catch → "Saving needs forge's dev server, which did not answer: …", sending the user to check a server that did answer.
- evidence: read
- severity: low
- size: function
- cause: catch-all wraps non-network errors
- confidence: likely

## SectionJump keeps a jumped-to section lit after folding a section changes what is at the top
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:50 (read)
- scenario: jump to "Size", then click a section header above or below to collapse/expand it (a click, not wheel/touchmove/keydown, so `release` never runs) without the scroller's `scrollTop` moving → `held` survives, `read` returns early on every mutation, and the bar keeps "Size" lit though another section now sits at the list's top line. `MANUAL` omits pointer input, and the hold only tracks scrollTop, not the target's position.
- evidence: read
- severity: low
- size: line
- cause: hold released only by scroll offset or wheel/touch/key
- confidence: likely

## A reveal for a var a story never reports stays pending forever when the frame reports no variables
- where: packages/forge/src/shell/cssVars/reveal.ts:58 (useRevealToken)
- scenario: a lens reveals a non-theme var while the focused trial's frame has reported an empty list (`storyReported` = `frame.vars.length > 0` is false) → `pending` is never cleared; later, any resubscribe (a frame report, focusing another trial whose story uses that name) calls `fn(pending)` at once and switches tab, clears the filter and unfolds a section the user never asked for. "Has reported" is conflated with "reported something non-empty".
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: line
- cause: empty report read as not reported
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

<!-- done: 5 findings, files read: 15 -->
