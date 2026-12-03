## Clicking the lit section in the jump bar does nothing, so it cannot take the reader back to that section's start
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:96 (SectionJump, `onChange={jump}` with `value={current}`)
- scenario: scroll partway into the Color section; `read` lights `color` as `current`. Click the Color icon to return to the section's top → SegmentedBar does not call `onChange` for the already-selected segment (packages/ui/src/components/Segmented/SegmentedBar.test.tsx:42, "does not call onChange when clicking the already-selected segment (default)"), so `jump` never runs and the list stays where it is. Every other icon jumps; the one for the section you are in is dead.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/SectionJump.tsx
- size: line
- cause: single-select bar swallows re-selecting the current value
- confidence: sure

## A save the dev server wrote but could not regenerate tokens for still drops the overrides, and blocks every later save
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:94 (useThemeSave save, history.reset after put)
- scenario: `api.put` returns `status` ok with `regenerated: false` and `problems` non-empty. The code still runs `history.reset` with every saved override removed, so the frame is sent `vars.set … null` and the trial reverts to the old generated CSS: the edit disappears from view though the notice says it was saved. And since the generated `THEME_SOURCES` was not rewritten, the next save's `deepEqual(stored.definition, THEME_SOURCES[THEME_NAME])` fails, refusing it with "has changed since this page loaded" until a reload. Should keep the overrides in force (and say so) when the tokens were not regenerated.
- evidence: read
- severity: low
- size: function
- cause: reset treats "written but not regenerated" as fully applied
- confidence: likely

## A reveal whose row is drawn as a ScaleStep never lands; it stays pending and, under a pinned global, re-renders the panel forever
- where: packages/forge/src/shell/cssVars/reveal.ts:64 (useRevealToken, layout effect querySelector `[aria-label="name"]`)
- scenario: a scale step overridden to `0` or to another unit makes TokenPanel draw that scale through `ScaleStep` (packages/ui/src/components/TokenPanel/Scale.tsx:259-273), whose only labeled element is `aria-label="<name> value"` (Scale.tsx:301), never the bare name. Reveal that token: the target is never found, so `asked`/`pending` are never cleared. `pending` then reopens the panel on every later `CssVarsChrome` mount (subscribeReveal fires at once). If the focused trial also pins a global, `effectiveGlobals` (packages/forge/src/shell/globals.ts:136) returns a new object each render → `useTrialSelection`'s memo misses → `useThemeTokens` returns a new array → `byTab` changes → the subscribe effect reruns, `subscribeReveal` calls back with `pending`, `rerender` fires, the mark fails again: an endless render cycle (each pass also re-runs `resolveTheme` and a `structuredClone` of the theme per override in `canSave`).
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: mark lookup depends on an aria-label not every row form carries; no give-up path
- confidence: likely

## Revealing a variable the story reports but does not use drops it while "Show variables the story doesn't use" is off
- where: packages/forge/src/shell/cssVars/reveal.ts:53 (useRevealToken subscriber)
- scenario: a lens reveals `--foo`, which the frame reports with `used: false` and is not in the theme manifest. `useStoryTokens` leaves it out of `story.tokens` while `showUnused` is false, so neither tab lists it; once `storyReported`, `pending` is set to null and nothing happens. The panel opens with no sign of the variable, though it exists and one checkbox would show it. `show` should turn on unused vars (or the lookup should consult the frame's full report) before giving up.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: reveal searches the filtered story list, not the frame's report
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

<!-- done: 4 findings, files read: 15 -->
