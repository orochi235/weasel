## Unrelated keyboard input clears the section jump hold
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:86 (SectionJump)
- scenario: Jump to the final short section so its header cannot reach the top of the list. Press a key elsewhere in the document without scrolling the list, then change a token value so the panel adds a text node or status row. The keydown clears the hold and the mutation recomputes the highlight from the section above, even though the list and its target stayed put.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document-wide input treated as manual list scrolling
- confidence: sure

## Saving a scale changes steps that the trial left unset
- where: packages/forge/src/shell/cssVars/themeScales.ts:127 (unsavedScales)
- scenario: Change the spacing scale's base, then empty a step's value field. The empty override lets that step fall back to the theme in the trial. Save to theme still writes the entire changed scale, including the emptied step, because its empty string passes the presence check. The token save also skips the empty string, so nothing preserves the prior theme value for that step.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty overrides count as active scale steps
- confidence: sure

## A saved step pin masks a later scale edit
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:88 (useThemeSave)
- scenario: Edit and save just one spacing step, which writes a pin for the generated token. Then edit the base of that scale and save again. The preview overrides all steps, but the save writes the scale and omits its generated steps from token edits. The existing pin still wins over the regenerated step, and the successful save removes its preview override, bringing back the former value for that step.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: function
- cause: generated steps are excluded without checking the final pin layer
- confidence: sure

## Undo or redo with no available step leaves a live preview without a cancel baseline
- where: packages/forge/src/shell/cssVars/varsHistory.ts:127 (useVarsHistory)
- scenario: Start dragging a scale thumb in a fresh trial, then press the undo shortcut while keeping the drag active. The panel's capture handler invokes undo even with no history. The step discards the pre-drag snapshot and history has no operation to apply. Canceling can then leave the control's compensating preview writes in persistence instead of restoring the full pre-drag state, including the stored scale edit.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: preview baseline discarded before checking whether history can step
- confidence: sure

## A save completing during a drag can make the preview permanent
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:150 (useThemeSave)
- scenario: Start saving a color override, then drag a spacing thumb before the request finishes. On success the save takes the current preview values as the post-save history state and resets history, consuming the drag's cancel snapshot. Canceling afterward can leave the rebased undo entry's after-state holding the abandoned drag value. Undo and redo can bring that value back even after the control's own cancellation restored its display.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts
- size: design
- cause: save rebase treats transient previews as committed history
- confidence: sure

## Finishing a save after its trial closes recreates deleted trial records
- where: packages/forge/src/shell/cssVars/varsHistory.ts:161 (useVarsHistory)
- scenario: With two trials open, start saving a token edit and close its trial before the server responds. Labkit deletes that trial's records. With no mounted view for the closed trial, the save's reset falls back to the old view and uses its persisted setters, recreating the overrides, scales, and history records for a trial that no longer exists.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: deferred reset treats a closed trial as an unmounted view of a live trial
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
<!-- done: 6 findings, files read: 15 -->
