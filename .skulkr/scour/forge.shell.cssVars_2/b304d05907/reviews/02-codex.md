## A save accepts an external revert over a newer definition this page already saved
- where: packages/forge/src/shell/cssVars/trialTheme.ts:22 (isKnown)
- scenario: Save a change to the theme, then externally restore its original JSON and save a second edit without reloading. The file matches the build-time source, so the panel accepts the external change and saves from the reverted definition even though its current baseline is the definition it last saved. The conflict check should flag the external revert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the build-time baseline remains valid after a successful write
- confidence: sure

## Saving a workspace background override in dark mode flattens the light-mode background
- where: packages/forge/src/shell/cssVars/saveTokens.ts:13 (derived)
- scenario: In the default theme's dark mode, edit the workspace background to a literal gradient and save. The existing `workspace` pin references the mode-varying `workspace-surface` through CSS `var()`. The save treats that pin as a literal and replaces it for both modes. The light mode should keep the existing gradient and its light surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: derived-value detection recognizes theme references but misses CSS token references
- confidence: sure

## Editing a token in a theme that extends another theme crashes the panel
- where: packages/forge/src/shell/cssVars/saveTokens.ts:174 (writeEdit)
- scenario: Configure Forge's documented `trialTheme` to select an emitted child of weasel, then edit a token such as `--wzl-space-1`. The save preview calls `axisDependencies` on the child without the parent lookup. The theme engine throws while resolving `extends`, and `attempt` rethrows during render. The panel should resolve the chain and save the edit in the selected child.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/trialTheme.ts
- size: design
- cause: token writes and axis analysis lack the theme chain used by rendering
- confidence: sure

## A save clears the overrides when a successful write did not regenerate tokens
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:185 (writeEdits)
- scenario: Use the panel with a ThemeApi that saves the definition without regenerating its CSS, returning the supported `regenerated: false, problems: []` result used by the theme store for non-emitting files. Forge marks the definition generated and clears the overrides even though the frame still needs them to show the edits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: regeneration failure is detected only when a diagnostic accompanies it
- confidence: sure

## Save eligibility includes previews that saving excludes
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:199 (useThemeSave)
- scenario: With no committed edits, drag a theme scale slider. The preview writes overrides to the rendered state and enables Save. Activating it while the drag is still open reads an empty committed state and silently returns. The button and list of edits left out should describe the same committed snapshot that Save uses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the save UI and execution use different edit snapshots
- confidence: sure

## Canceling a preview can erase another view's committed edits
- where: packages/forge/src/shell/cssVars/varsHistory.ts:287 (usePreviews)
- scenario: Mount two panels on the same trial, as in the shared-view history tests. Preview a slider in A, commit an unrelated token in B, then cancel A's drag. B's commit includes the preview in its starting snapshot, and A's cancel restores its entire old snapshot, erasing B's committed token while leaving B's history entry in place. Cancel should put back only the abandoned preview and keep B's commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: previews use shared persisted values with a per-view rollback snapshot
- confidence: sure

## The scale preview accepts conflicting writes that make the real save abort
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: In a theme whose `font-size` and `space` scales read the same base seed, edit both to different bases. Each probe applies one scale with a fresh write map, so the second probe accepts overwriting the first scale's seed. The final batch detects the incompatible requests and rejects the whole save. The conflicting scale should be listed as left out while the compatible edits remain savable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent probes lose the seed-write conflicts tracked by the final batch
- confidence: sure

## A second view can overwrite a same-tick commit with stale trial state
- where: packages/forge/src/shell/cssVars/varsHistory.ts:87 (useVarsHistory)
- scenario: With the two panels sharing a trial and persistence store as in the history tests, batch a write of token A in the first and token B in the second before React commits a render. The first panel's ahead state is private to it. The second computes and persists its entire state from its old render, dropping A and replacing its history. Both edits and their undo information should survive.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: full-state writes start from each view's last render
- confidence: sure

## A child theme drops trial choices for axes inherited from its parent
- where: packages/forge/src/shell/cssVars/trialTheme.ts:62 (useTrialTheme)
- scenario: Pick a child theme that inherits weasel's mode and density, and open a light, compact trial. The selection hook is passed only the child's local axes. Before a frame report, the token panel resolves its fallback values using the inherited defaults of dark and comfortable. The selection should include the axes the whole theme chain declares.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis selection uses the leaf definition instead of the theme chain
- confidence: sure

## Saving a parent theme leaves a mounted child's fallback tokens stale
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:43 (useThemeTokens)
- scenario: Mount the panel for a child of weasel before its frame has reported a token inherited from weasel. Save a change to that token from another trial using weasel. The parent's generated definition changes, but the child hook's external-store snapshot, selection, and memo dependencies retain their old identities. The child's fallback continues to show the old parent value.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: the fallback depends on ancestor definitions that its subscription and memo do not track
- confidence: sure

## Decimal unitless zero is read back as the default spacing step
- where: packages/forge/src/shell/cssVars/themeScales.ts:60 (inPx)
- scenario: In a custom theme without a definition file, report a spacing ladder starting with `--wzl-space-1: 0.0` followed by pixel values. The same CSS length written as `0` counts as zero, but `0.0` falls back to the stock 2px step and the fitted scale starts at 2. Both spellings should give a base of zero.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the unitless-zero parser accepts only integer spellings
- confidence: sure

## A pasted priority marker can be saved even though the trial drops it
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:101 (editsIn)
- scenario: Paste `4px !important` into a theme token such as `--wzl-panel-border-width`. The structural safety check accepts it, but the frame passes it as the CSSOM value argument without a priority argument, so the browser drops the override. The save still treats it as active and writes the priority marker to the definition. The save should leave the rejected field in the trial with the other values the frame does not take.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/overrides.ts
- size: function
- cause: structural validation is used as a proxy for CSSOM acceptance
- confidence: sure

## A scale save can write a different set of steps than the trial previewed
- where: packages/forge/src/shell/cssVars/themeScales.ts:172 (editedScales)
- scenario: Select an emitted child theme that defines its own `space` scale with a different set of step names. The trial editor still generates the default theme's `--wzl-space-1` through `--wzl-space-8` overrides. Save accepts that scale edit by name and writes it to the child's own steps, then clears the overrides on the original names. The displayed steps go back to their inherited values while the child's different steps change.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: scale generation and save eligibility use default-theme step names without checking the destination scale
- confidence: sure

## A scale can be shown as savable even though its existing pin cannot be removed
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: A theme has a mode-specific pin on `space-1`. In a trial with a custom mode global the theme axis does not recognize, edit the otherwise mode-independent spacing scale. The scale probe succeeds and the Save button offers it. The actual save fails in `unpinTokens` because the mode for removing the pin is unknown, so even unrelated eligible edits cannot be saved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: save eligibility skips the required unpin operation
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
<!-- done: 14 findings, files read: 10 -->
