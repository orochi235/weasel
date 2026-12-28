## Editing a theme that extends another theme throws
- where: packages/forge/src/shell/cssVars/saveTokens.ts:175 (writeEdit)
- scenario: An extending theme inherits the parent's tokens and the user edits one of them. Save eligibility calls axisDependencies without its parent lookup, so foldChain throws during panel render instead of allowing the child to pin the inherited token. The same failure occurs editing a token declared by the child.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/trialTheme.ts
- size: design
- cause: definition lookup missing from token save
- confidence: sure

## Save availability follows a drag preview while Save uses the committed edits
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:199 (useThemeSave)
- scenario: A scale drag previews the trial's first edit while it is still held. The Save row appears based on those preview values, but invoking Save returns immediately because committed history has no edits. With prior committed edits, the row can describe a different set of edits from the ones actually written.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: preview state used for save eligibility
- confidence: sure

## Saving the workspace background replaces it in both modes
- where: packages/forge/src/shell/cssVars/saveTokens.ts:13 (derived)
- scenario: In light mode, edit the built-in workspace background to `#eee` and save. Its definition uses CSS var() references to the mode-dependent workspace colors. The save classifies it as a literal and replaces the shared semantic value, so dark mode loses its striped background too. The edit should pin the selected mode and leave dark mode's derivation intact.
- evidence: read
- severity: medium
- size: function
- cause: dependency detection ignores CSS variable references
- confidence: sure

## An abandoned drag can become a persisted edit after reload
- where: packages/forge/src/shell/cssVars/varsHistory.ts:92 (useVarsHistory)
- scenario: Hold a scale slider away from its starting point long enough for lab persistence to flush, then reload the page with the drag still held. Preview writes the same trial override and scale records as a commit, but the pre-drag state is held only in refs and no undo step is written. The next mount treats the preview as a committed edit and can save it to the theme.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: transient and committed edits share persisted records
- confidence: sure

## Returning the theme file to its original contents bypasses conflict detection
- where: packages/forge/src/shell/cssVars/trialTheme.ts:22 (isKnown)
- scenario: Save a spacing change successfully, then restore the original theme JSON on disk without reloading the panel. Save a color edit from that same panel. The original definition still passes isKnown even though the panel has moved on to the last generated definition, so the color save silently adopts the reverted spacing instead of reporting that the file changed.
- evidence: read
- severity: medium
- size: line
- cause: original and latest written definitions remain equally valid baselines
- confidence: sure

## Releasing one slider commits another slider's unfinished preview
- where: packages/forge/src/shell/cssVars/varsHistory.ts:140 (useVarsHistory.commit)
- scenario: Drag a font-scale thumb and a spacing-scale thumb with separate touches. Release the font thumb while the spacing thumb is still held, then cancel the spacing drag. The font commit consumes the shared preview and records both sets of values, so cancel cannot restore spacing and its unfinished value is eligible to save.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: design
- cause: preview state has no gesture owner
- confidence: likely

## Scale saves can assign generated values to the wrong steps
- where: packages/forge/src/shell/cssVars/themeScales.ts:49 (scaleValuesFor)
- scenario: A configured child theme redeclares the spacing scale with the same step names in reverse order and keeps a step rule. Edit the spacing base in that trial. The preview labels the generated values using the default theme's step order. The save writes the base into the child's scale, whose generator assigns the values in reverse order, then clears the preview overrides. The saved trial shows different values from the preview.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: scale generation keyed to default-theme step order
- confidence: sure

## Theme selection drops axes inherited from a parent theme
- where: packages/forge/src/shell/cssVars/trialTheme.ts:62 (useTrialTheme)
- scenario: A configured theme extends weasel and leaves axes undeclared. Open a light, roomy trial of that theme. Before the frame reports, the panel resolves inherited tokens with an empty selection because it reads only the child's axes, so the fallback displays dark, comfortable values. The selection should retain the trial's choices for the inherited axes.
- evidence: read
- severity: medium
- size: function
- cause: selection built from local axes only
- confidence: sure

## A quick change back to the prior value leaves a no-op Undo step
- where: packages/forge/src/shell/cssVars/varsHistory.ts:160 (useVarsHistory.commit)
- scenario: With a token already overridden to `12px`, change it to `13px` and back to `12px` within the coalesce window. Both commits change their immediate input, so the equality guard lets them through and history coalesces them into one entry whose endpoints are identical. Undo consumes that entry without changing any value, requiring an extra Undo to reach the preceding edit.
- evidence: read
- severity: low
- fix: packages/history/src/recording.ts
- size: function
- cause: equality checked before coalescing only
- confidence: sure

## Files read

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

<!-- done: 9 findings, files read: 10 -->
