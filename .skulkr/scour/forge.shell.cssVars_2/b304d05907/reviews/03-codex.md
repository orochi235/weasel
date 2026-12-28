## A save can clear overrides without regenerating the stylesheet
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:185 (writeEdits)
- scenario: A supplied ThemeApi writes the definition and returns a successful result with regenerated false and an empty problems list, which the interface allows. The save marks the definition as generated and clears the trial overrides even though the running frame still uses its old tokens. It should keep those overrides until regeneration succeeds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: regeneration failure requires unrelated diagnostic text
- confidence: sure

## Editing an extending theme throws while rendering the save controls
- where: packages/forge/src/shell/cssVars/saveTokens.ts:175 (writeEdit)
- scenario: The theme generator includes a child definition extending weasel, and a workshop selects it through themeOf. A normal token edit triggers editsIn during render, which calls axisDependencies with no parent lookup. foldChain throws for the missing parent, although useThemeTokens can resolve the same theme with a lookup.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/trialTheme.ts
- size: design
- cause: save resolves the leaf definition without its inheritance chain
- confidence: sure

## A later reset in one token change batch leaves the earlier override in force
- where: packages/forge/src/shell/cssVars/useVarsEdits.ts:29 (written)
- scenario: A typed caller batches setting a token to 8px and then resetting the same token with null. The batch strips out the reset and writes 8px. Applying the same two changes in order should leave the override absent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resets only remove the pre-batch value
- confidence: sure

## Canceling a preview in one view discards edits committed in another
- where: packages/forge/src/shell/cssVars/varsHistory.ts:287 (usePreviews)
- scenario: Open two views sharing a trial as in useVarsEdits.test.tsx. Start a size drag in the first and commit an unrelated color in the second. Cancel the drag in the first. Cancel emits its full pre-drag snapshot into shared persistence, erasing the color while the journal still has the second view's commit. The size alone should revert.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: shared persisted state with view-local preview snapshots
- confidence: sure

## Saving from another view writes an uncommitted drag to disk
- where: packages/forge/src/shell/cssVars/varsHistory.ts:137 (useVarsHistory)
- scenario: With two views of the same trial, preview a theme token drag in the first and save from the second while the drag is active. The first has persisted the live preview, but only its own history knows the pre-drag state. The second view returns the preview from committed() and writes it to the theme file even if the drag is then canceled.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: committed state inferred from a view-local preview flag
- confidence: sure

## Save availability and exclusions are computed from values that Save ignores
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:199 (useThemeSave)
- scenario: Start with no overrides and drag a numeric theme token without releasing it. The preview updates state and enables Save, but invoking it while the drag is open uses history.committed() and sends no request. Conversely, a temporary preview can make the controls list an exclusion that the committed save does not have.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: save controls classify preview state while the action classifies committed state
- confidence: sure

## A failed save notice survives a switch to a selection where the edits can be saved
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:207 (useThemeSave)
- scenario: A save for one density fails and the user changes density without changing the trial overrides. The notice still describes the previous attempt even though the target branch is different and may accept the same edits. Save records compare theme name and overrides but never the selection that was saved.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/saveRecords.ts
- size: function
- cause: save notice identity omits the axis selection
- confidence: sure

## The preview and save apply a custom scale's factors to different steps
- where: packages/forge/src/shell/cssVars/themeScales.ts:23 (SCALE_SOURCES)
- scenario: Select a generated standalone theme with the standard font-size step names in a different order and a literal base and factors of the same length. The panel reads that theme's factors, but dragging assigns the factors to the default theme's order. The save writes the factors against the selected theme's order and clears the preview overrides, causing the font sizes to move again.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: scale generation takes steps from a global default while save takes them from the selected definition
- confidence: sure

## Save offers two scale edits that cannot be written together
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: A generated standalone theme defines the standard font-size and space scales with a common base seed. Edit the two scales to different bases. Classification tries the first edit and then tries the second against its output, accepting both because each individual call has only one seed write to check. Save submits both in a single call, which rejects the conflicting writes. The controls should identify the conflict before offering to save both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: classification checks individual write sets while saving checks their union
- confidence: sure

## A child theme's fallback token values stay cached after a parent save
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:43 (useThemeTokens)
- scenario: A child theme is open without a frame report for an inherited token. Save a new value for that token in the base theme from another trial. The generated change is published, but the child's own definition and selection retain their identity. The fallback value stays memoized from the old parent, even though rebaking the child would read the new parent definition.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: cache invalidation tracks the leaf definition alone
- confidence: sure

## Two views committing in the same tick can overwrite each other's edits
- where: packages/forge/src/shell/cssVars/varsHistory.ts:87 (useVarsHistory)
- scenario: In the two-view setup from useVarsEdits.test.tsx, call the first view's write for a size and the second view's write for a color inside one act callback. The first write updates persistence immediately, but the second view has not rendered and its own ahead ref is empty. It starts from the old rendered snapshot, replacing the first override and publishing a journal that omits the first edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: commit starts from a view-local render snapshot and journal
- confidence: sure

## A failed request is attributed to edits made after it started
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:219 (useThemeSave)
- scenario: Save one token value, replace it with a different value while the request is in flight, then let the original request fail. The error record is stamped with history.committed() at response time, so it stays current for the new value that was never submitted. The failed save notice should be tied to the edits that made the request.
- evidence: read
- severity: low
- fix:
- size: line
- cause: failure notice captures the response-time state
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

<!-- done: 12 findings, files read: 10 -->
