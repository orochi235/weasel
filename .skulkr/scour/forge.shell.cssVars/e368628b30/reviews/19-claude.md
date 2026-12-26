## A trial on another theme shows weasel's values for every token its frame has not reported
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:18 (useThemeTokens)
- scenario: The shell config's `trialTheme` names `win9x` (apps/forge does this from its Theme global) and the focused trial shows it. The hook takes only `globals` and `vars`, and falls back to `resolveTheme(weaselTheme, selection)`. A frame reports only the custom properties its document references with `var()`, so every other token, and all of them until the first report, is listed at weasel's value as if it were the trial's. `scalesFor` then fits the scale to those values. The panel already has the trial's theme name and definition from `useTrialTheme`, but does not pass them here. The same fallback also ignores the definition `noteGenerated` keeps, so after a save clears an override, an unreported token goes back to its value from before the save while the scale's base shows the saved one. It should show the trial theme's value, or say the value is not known.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/config.ts
- size: design
- cause: fallback hard-wired to weaselTheme
- confidence: sure

## Save writes every token as text, so an easing, a font stack and a number lose the shape the definition stores
- where: packages/forge/src/shell/cssVars/saveTokens.ts:161 (writeEdit; also `literal`, line 67)
- scenario: Edit `--wzl-ease-out-cubic` to `cubic-bezier(0.2, 0, 0, 1)` and save. The pin `{ value: [0.33, 1, 0.68, 1], type: 'cubicBezier' }` becomes `{ value: 'cubic-bezier(0.2, 0, 0, 1)', type: 'cubicBezier' }`. `--wzl-font-ui`'s list becomes one string, and `--wzl-z-modal`'s `1000` becomes `'1200'`. `toDtcg` then exports a string as the `$value` of a cubicBezier, fontFamily or number token. Theme already exports `parseTokenValue`, documented as turning "text a person edited" back into "the shape a definition stores", and the theme editor uses it and keeps numbers as numbers (`tokenValueFromText`). Two editors of one file therefore store the same edit differently.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: CSS text stored without parsing it for the token's type
- confidence: sure

## A commit made during a slider drag makes the drag's preview permanent, so canceling the drag no longer puts it back
- where: packages/forge/src/shell/cssVars/varsHistory.ts:155 (commit), with `take` in usePreviews
- scenario: Drag step A of a scale, which previews A at 20px, and while it is held commit an edit to B (a second finger on B's Reset). `written` builds B's state from `current()`, which includes A's preview, and `commit` takes the state from before the previews and lets go of it. Then press Escape. The slider previews its start, so `preview` records `before = current()`, which is A at 20px, and then calls `cancelPreview`, which emits that state. A stays at 20px although its drag was canceled. If the drag is released instead, undoing it goes back to the mid-drag value, not to where the drag began. `settle` handles the same overlap by rebasing the open preview; `commit` does not.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: function
- cause: a commit absorbs and drops another gesture's open preview
- confidence: sure

## One scale edit that cannot be saved blocks every other edit, where a token edit in the same position is skipped
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:66 (editsIn)
- scenario: The trial's density global holds a value the theme does not offer (`cozy`), so `selectionFor` leaves density out. Edit the font base and a gray, then save. A token whose branch is not known is filtered out by `canSave` and stays the trial's own, as the `useThemeSave` doc promises for an override "whose branch the trial's globals do not pick". Scales come straight from `unsavedScales` with no such check, so `applyScaleEdits` throws on `seeds.ui-base differs by density` and nothing is written, the gray included. With the scale edit alone, `pending` is true, so the panel offers a Save that can only fail. Switching the font scale's rule, which is refused at any density, blocks unrelated color edits the same way until it is undone.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/themeScales.ts
- size: function
- cause: savability checked per token but not per scale
- confidence: sure

## Save writes a value the frame refused to apply, then clears the override
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:69 (editsIn)
- scenario: Paste `#ff0000;` with its semicolon, copied from a stylesheet, into a color token. The frame's `isSafeOverride` rejects any value holding `{`, `}` or `;`, so the story keeps showing the theme's color. `editsIn` leaves out only emptied values, so Save writes `#ff0000;` into the theme's definition as the token's value, and the trial never showed it. An emptied field is left out for exactly this reason (`isUnset`: "The frame takes no declaration from it ... and a save leaves the token alone"), so the panel gives two answers for overrides that are not in force.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/overrides.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: the save filter does not share the frame's rule for which overrides apply
- confidence: sure

## Committing the value already in force adds an undo step that does nothing and drops the redo steps
- where: packages/forge/src/shell/cssVars/varsHistory.ts:145 (commit)
- scenario: Override `--wzl-radius-md` to 6px, make another edit and undo it, then retype `6` in the radius field and blur. The number field commits retyped text even when the amount is unchanged. `write` builds a state equal to the current one, and `commit` pushes a swap between two equal states. The redo step is lost, and the next Undo changes nothing visible. `settle` compares the two states with `deepEqual` before it records a step; `commit` does not.
- evidence: read
- severity: low
- size: line
- cause: no equality check before recording a step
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

<!-- done: 6 findings, files read: 18 -->
