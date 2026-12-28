## Editing a theme that extends another theme throws while rendering the panel
- where: packages/forge/src/shell/cssVars/saveTokens.ts:175 (writeEdit)
- scenario: Point CssVarsPanel at a theme source that extends weasel and edit an inherited token such as --wzl-font-size-md. editsIn calls applyTokenEdits during render. writeEdit calls axisDependencies without a parent lookup, so foldChain throws that weasel is undefined. attempt only catches EditError, so the panel fails instead of saving the override in the child theme.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/trialTheme.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: save analysis omits parent theme lookup
- confidence: sure

## A hand edit to an already pinned scale step leaks into other densities
- where: packages/forge/src/shell/cssVars/saveTokens.ts:177 (writeEdit)
- scenario: Give weasel's font-size-md step a plain 16px pin, change the font scale in Comfortable, then hand-edit that step to 17px before saving. applyEdits unpins only the generated steps, leaving the hand-edited pin in place. writeEdit replaces that pin's value globally, so Compact and Roomy also get 17px. The hand edit over the scale should affect Comfortable alone.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: hand-edited steps bypass selection-scoped pin replacement
- confidence: sure

## Two same-length scale step lists can make Save change different tokens from the preview
- where: packages/forge/src/shell/cssVars/themeScales.ts:172 (editedScales)
- scenario: Configure a theme with the weasel space scale's eight steps in a different order, for example 2, 1, 3 through 8. Forge previews edits against the default theme's order, and editedScales classifies those same overrides as generated, while applyScaleEdits writes a rule that generates in the active theme's order. Clearing the overrides swaps the values of the first two steps compared with the preview.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: scale generation and persistence use different step lists
- confidence: sure

## A preview can enable a Save button that does nothing
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:199 (useThemeSave)
- scenario: Start with no committed edits and drag a scale slider to a new value. The preview's persisted overrides make the Save button appear enabled. Activate it while the drag remains open, for example from the keyboard or with a second pointer. save reads history.committed(), finds no edits, and returns. The button and its left-out list should be based on the same edits that clicking it will save.
- evidence: read
- severity: low
- size: function
- cause: preview state drives eligibility while committed state drives writes
- confidence: sure

## An in-flight save clears overrides after the trial switches themes
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:231 (useThemeSave)
- scenario: In a workshop whose theme follows a global, edit --wzl-gray-50 under weasel, save, and switch that trial to another theme while the PUT is pending. The reply writes weasel, then settles the same trial's history and removes its override under the new theme. The new theme never received the value, so the trial should keep the override while it shows that theme.
- evidence: read
- severity: medium
- size: design
- cause: save settlement has no current theme check
- confidence: sure

## Canceling a preview in one view can erase a commit from another view
- where: packages/forge/src/shell/cssVars/varsHistory.ts:283 (usePreviews)
- scenario: Mount two useVarsEdits views under the same TrialIdContext and Persistence, as the existing multi-view tests do. Preview token A in the first view, let it render in both views, then commit token B in the second. The second view has no local preview baseline and persists both changes as committed. Canceling A in the first view restores its snapshot from before both edits, erasing B while leaving a history entry that can replay A.
- evidence: read
- severity: medium
- size: design
- cause: shared trial records have view-local preview ownership and baselines
- confidence: sure

## Two views committing before a render can lose the first edit
- where: packages/forge/src/shell/cssVars/varsHistory.ts:87 (useVarsHistory)
- scenario: In the existing two-view useVarsEdits setup, call write for token A in the first view and write for token B in the second within one batched callback, before either view renders. B starts from its own stale rendered state and history, then replaces both trial records. The result and its undo history lose A.
- evidence: read
- severity: medium
- size: design
- cause: live state and history are synchronized across views only by rendering
- confidence: sure

## Changing a parent theme leaves inherited fallback token values stale
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:43 (useThemeTokens)
- scenario: With a generated child theme extending weasel, mount the child panel before its frame reports --wzl-radius-md. A save in another trial regenerates weasel with a new radius. The child definition and selection retain their identities, so the child panel's cached resolution still shows the old inherited radius, even if another render happens. Its fallback should resolve against the updated parent.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: memo and subscription track only the child definition
- confidence: sure

## A child's inherited axes are omitted from the trial selection
- where: packages/forge/src/shell/cssVars/trialTheme.ts:62 (useTrialTheme)
- scenario: Give a generated theme a definition extending weasel without redeclaring mode, and select Light in a trial using the child. useTrialTheme passes only the child's own axes to useTrialSelection, so the result lacks mode. Before the frame reports --wzl-surface, useThemeTokens bakes the inherited axis but resolves it at weasel's dark default and shows the dark value for the light trial.
- evidence: read
- severity: medium
- size: function
- cause: trial selection reads unmerged axis declarations
- confidence: sure

## A scale that cannot be unpinned blocks otherwise savable token edits
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: Give a font scale step a mode-specific pin and use the panel with a known density and an unrecognized mode global such as sepia, which useTrialSelection deliberately omits. Edit the font scale and --wzl-gray-50. Scale preflight accepts the font edit because its rule uses density. applyEdits then fails while unpinning its generated step because mode is unknown, and writes neither edit. The scale should be listed as left out while the independent gray edit is saved.
- evidence: read
- severity: medium
- size: function
- cause: preflight skips the scale's unpin step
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

<!-- done: 10 findings, files read: 10 -->
