## Saving a scale commits a step the user emptied
- where: packages/forge/src/shell/cssVars/themeScales.ts:124 (unsavedScales)
- scenario: Edit the font scale, then empty one step's field. The empty override makes the trial use the theme value for that step. Save to theme still writes the scale and changes that step on disk, since the empty override counts as present here and useThemeSave skips it as a token edit.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: line
- cause: empty override counted as an effective override
- confidence: sure

## Undo or redo can leave a preview applied with no way to cancel it
- where: packages/forge/src/shell/cssVars/varsHistory.ts:127 (useVarsHistory)
- scenario: Start previewing a token change with no redo entry and press the panel's redo shortcut. The captured shortcut calls step even with redo unavailable. Step discards the preview baseline before the history no-op. Cancel can no longer restore the original value, and a later commit uses the preview value as its undo baseline.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts
- size: function
- cause: preview baseline discarded before checking whether a step can run
- confidence: sure

## A save can overwrite edits made while its panel was hidden
- where: packages/forge/src/shell/cssVars/varsHistory.ts:160 (useVarsHistory)
- scenario: Begin saving in trial A, switch to B, return to A and edit another token, then switch back to B before the save finishes. At completion A has no mounted view, so the original save reads the original view's stale snapshot and resets A's persisted overrides and history from that snapshot, losing the second edit.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: async save falls back to a stale unmounted view
- confidence: sure

## Scale saves clear regenerated steps that existing pins still mask
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:114 (useThemeSave)
- scenario: Save a font scale with a hand-edited step, which creates a pin for that step. After regeneration, edit the scale again so the trial shows a different value for the pinned step. The second save writes the scale and clears all its overrides, but the existing pin still wins normalization for that density. The step snaps back to the old pinned value despite the success notice.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/saveScales.ts, packages/forge/src/shell/cssVars/saveTokens.ts
- size: design
- cause: generated overrides excluded from token writes without checking the effective saved value
- confidence: sure

## A pinned font base step makes the scale control display the wrong base
- where: packages/forge/src/shell/cssVars/themeScales.ts:77 (standingScale)
- scenario: Keep the comfortable font scale's base at 15 and save a manual edit of its ×1 step, font-size-md, to 20px. On reopening after regeneration, the Base field shows 20 even though the stored base is 15 and the other steps still come from 15. Editing a factor or rule from this state can regenerate the whole scale from 20.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: design
- cause: the reconstruction treats an independently pinned token as the scale parameter
- confidence: sure

## A save completing mid-drag forgets what drag cancellation should restore
- where: packages/forge/src/shell/cssVars/varsHistory.ts:134 (useVarsHistory)
- scenario: Start a save with one committed token edit, then drag a spacing scale while the request is out. Let the save finish before releasing the pointer. The save resets history to the current overrides including the drag preview and drops the preview baseline. Cancelling the drag can no longer restore the post-save state through cancelPreview. Even a control that sends its starting value again on cancel can leave new overrides behind, because the original baseline recorded their absence.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: save rebases committed history and live preview as a single state
- confidence: sure

## Section selection stays stale when resizing clamps the list without changing its children
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:89 (SectionJump)
- scenario: Scroll to a category in a narrow docked panel, then widen the dock so controls and token rows fit on fewer lines. If a different heading now crosses the top of the list at the same scrollTop, the bar keeps the previous category selected until another DOM mutation or scroll occurs. The observer watches child insertion and removal, so layout-only changes do not trigger a read.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/SectionJump.tsx
- size: function
- cause: section geometry can change without an observed event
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

<!-- done: 7 findings, files read: 15 -->
