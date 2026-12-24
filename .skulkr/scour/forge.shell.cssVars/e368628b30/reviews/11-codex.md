## Scrolling outside the variable list can change the selected jump category
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:94 (SectionJump)
- scenario: Jump to the last category in a list where its heading cannot reach the top, then wheel over another scrollable pane. The document listener releases the hold and the captured scroll reads an earlier category even though the variable list stayed at the chosen position.
- evidence: read
- severity: low
- size: function
- cause: manual scroll detection is scoped to the entire document
- confidence: sure

## The visible category can go stale when the variables panel is resized
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:91 (SectionJump)
- scenario: Resize a torn-out CSS Vars tile until labels or controls wrap and a different section crosses the list's top line. A resize without a child-list mutation or a scroll event leaves the old category selected until another observed event occurs.
- evidence: read
- severity: low
- size: function
- cause: the scroll indicator never observes layout size changes
- confidence: likely

## Filtering a scale makes its group reset leave hidden step overrides behind
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:157 (TrialVarsPanel)
- scenario: Change the font scale's base, filter to font-size-md, then click Reset font. The scale receives only the matching token, so the group reset drops only that step's override. Clearing the filter shows the other steps still overridden.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: the group reset operates on display-filtered membership
- confidence: sure

## Saving a scale can silently restore a step's old theme pin
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:89 (useThemeSave)
- scenario: Save a hand edit to font-size-2xs so it gains a density-specific pin. After reload, change the font scale's base in that density and save. The preview overrides every step, but the generated-step exclusion keeps the existing pin out of the token edits. The save clears the preview, and the pinned step returns to its old value while its neighbors keep their new values.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts, packages/forge/src/shell/cssVars/saveScales.ts
- size: design
- cause: save assumes generated steps have no higher-priority pin
- confidence: sure

## Saving from a Win9x trial writes the Weasel theme file
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:84 (useThemeSave)
- scenario: Select Win9x in the Forge app's Theme global, edit a token the Theme tab displays from the trial report, and click Save to theme. The panel writes themes/weasel.json and removes the trial override. The selected theme's definition never receives the edit.
- evidence: read
- severity: high
- fix: packages/forge/src/shell/cssVars/useThemeTokens.ts, packages/forge/src/shell/cssVars/themeScales.ts
- size: design
- cause: theme saving and scale lookup are hard-coded while the trial theme is selectable
- confidence: sure

## A save that finishes during a slider drag can keep a canceled preview
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:152 (useThemeSave)
- scenario: Start a save for one token, drag a different scale's slider before the response arrives, and press Escape after the response. Success reads the live preview and retains it as an edit, then resets history and drops the pre-drag snapshot. The slider's cancellation can no longer restore the original pre-drag state.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/varsHistory.ts, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: save completion rebases committed history using provisional slider values
- confidence: sure

## A history shortcut with no available step can strand an active preview
- where: packages/forge/src/shell/cssVars/varsHistory.ts:128 (useVarsHistory)
- scenario: Drag a scale slider and press the panel's redo shortcut with no redo entry before canceling the drag. The shortcut discards the preview's rollback snapshot even though history cannot move. When the slider previews its start again on cancellation, it takes a new snapshot of the dragged value, which cancel then restores without a committed undo step.
- evidence: read
- severity: medium
- size: line
- cause: an unavailable history step consumes the preview rollback snapshot
- confidence: sure

## Cross-tab variable edits can leave an already connected iframe stale
- where: packages/forge/src/shell/cssVars/useVarsEdits.ts:34 (useVarsEdits)
- scenario: Open the same iframe-backed trial in two workshop tabs with shared persistence and edit a variable in one. Persisted state updates the other panel, but its iframe gets no vars.set message because only a local history operation sends the diff. FrameView reapplies persisted overrides in the connection handshake, so the remote panel and story disagree until the frame reconnects.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx, packages/forge/src/shell/frameLink.ts
- size: function
- cause: persistence updates bypass live frame synchronization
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

<!-- done: 8 findings, files read: 15 -->
