## Section jump keeps a stale selection when manual input does not scroll
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:86 (SectionJump)
- scenario: Jump to a bottom section whose heading cannot reach the top, then wheel down at the bottom of the list. The wheel clears the hold, but the unchanged scroll position emits no scroll event, leaving the jumped section highlighted instead of the section at the top after manual scrolling resumes.
- evidence: read
- severity: low
- size: line
- cause: releasing the hold does not reread the list
- confidence: sure

## The focused panel saves to the lab's axis branch when a story overrides globals
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:252 (FocusedCssVars)
- scenario: Use a CSF story with globals fixing dark mode while the lab is light, as supported by the loader and exercised in loadCsfModule.test.tsx. The trial applies the story's globals over the lab and trial settings, and the panel shows the trial's reported value. Saving an edit to a mode-dependent token targets light because the panel passes only lab globals and trial pins.
- evidence: read
- severity: high
- fix: packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/trialFrames.ts
- size: design
- cause: the save selection omits the story's effective globals
- confidence: sure

## Clearing a scale step still allows the scale save to write that step
- where: packages/forge/src/shell/cssVars/themeScales.ts:127 (unsavedScales)
- scenario: Change the spacing scale's base, then empty one step field and leave the other generated steps in place. The trial uses the theme's old value for the emptied field. The empty string counts as present when qualifying the scale for saving, then useThemeSave skips it as a token edit, so saving changes the cleared step on disk along with all other steps.
- evidence: read
- severity: medium
- size: line
- cause: the eligibility check counts unset overrides as active steps
- confidence: sure

## A saved step pin silently overrides a subsequent scale save
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:88 (useThemeSave)
- scenario: Edit one spacing step by hand and save it, creating a pin for the step. Then change the spacing scale's base and save again. The trial preview replaces all steps, including the pinned one, but the second save writes only the scale rule and clears the preview. The old pin still wins at the previously edited step.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: function
- cause: generated steps are excluded from token edits even when a selected pin supersedes their generator
- confidence: sure

## A history shortcut can orphan a preview when there is no history step
- where: packages/forge/src/shell/cssVars/varsHistory.ts:127 (useVarsHistory)
- scenario: With no committed edits, start dragging a scale step and press the undo shortcut while the drag is open. The panel routes the shortcut even when Undo is disabled. The step drops the preview baseline and undo has no entry to apply. Canceling the drag can no longer restore the pre-drag overrides and a later commit can use the preview as its own baseline.
- evidence: read
- severity: medium
- size: function
- cause: step discards the preview baseline before checking for an available step
- confidence: sure

## A save that finishes after a trial closes recreates its deleted records
- where: packages/forge/src/shell/cssVars/varsHistory.ts:161 (useVarsHistory)
- scenario: Start a theme save and close the trial while the store request is outstanding. Labkit deletes the trial's records. On success there is no mounted history for that ID, so the save resets the unmounted history through its old persistence setters, recreating the override, scale and history records for the deleted trial.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/labkit/src/state/usePersistedState.ts
- size: design
- cause: post-save fallback treats a deleted trial like a temporarily unmounted view
- confidence: sure

## Saving an edit from an alternate theme modifies Weasel's theme file
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:84 (useThemeSave)
- scenario: In the Forge app select Platinum or Win9x with the Theme global, change a token shared with Weasel, and press Save to theme. The panel displays the active trial's reported value but saves the override into themes/weasel.json. The alternate theme has its own definition and can continue showing its old value once the trial override is cleared.
- evidence: read
- severity: high
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/themeScales.ts
- size: design
- cause: the save target is hard-coded independently of the active theme
- confidence: sure

## A value filter can cancel the drag editing the value it matches
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:111 (TrialVarsPanel)
- scenario: Filter the theme panel by an exact-sized value such as 16px, with multiple visible spacing steps after adjusting the scale or its steps to that value. Drag a visible step until its value differs. The preview changes the data used by the filter, so the dragged step vanishes or the whole slider unmounts mid-gesture. The slider loses its edited target and cancels the gesture before release.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: function
- cause: list membership tracks preview values during the editing gesture
- confidence: likely

## A save completing mid-drag promotes the drag preview to an undoable edit
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:151 (useThemeSave)
- scenario: Save a committed token edit, then start dragging a different scale step while the request is pending. If the save completes before the drag ends, history.current returns the drag preview and reset records it as the new undo step. Reset also clears the preview baseline. Canceling the drag may put back the visible value through the control's callbacks, but the recorded redo can still restore the canceled preview.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts
- size: design
- cause: save cleanup rebases transient preview state as committed history
- confidence: sure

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
<!-- done: 9 findings, files read: 15 -->
