## The save preflight throws for an emitting theme that extends another
- where: packages/forge/src/shell/cssVars/saveTokens.ts:175 (writeEdit)
- scenario: Add an emitting theme under packages/theme/themes that extends weasel, select it through the documented trialTheme hook, and edit space-2. The panel resolves it with the parent lookup, but save preflight calls axisDependencies without that lookup. foldChain throws during render, even for edits of the child's own tokens. Saving should use the same chain and write inherited token overrides in the child.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts, packages/forge/src/shell/cssVars/trialTheme.ts
- size: design
- cause: token save omits the parent definition lookup
- confidence: sure

## The workshop reports that shipped desktop themes have no definition file
- where: packages/forge/src/shell/cssVars/trialTheme.ts:60 (useTrialTheme)
- scenario: Select Win9x or Platinum in apps/forge and edit a token with a known pin such as surface. The panel reports that the theme has no file to save to, although the dev server registers and serves its source JSON. The panel should recognize a registered source and prepare the edit against it.
- evidence: read
- severity: medium
- fix: apps/forge/forge.shell.tsx, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: source discovery is limited to the generated emitting theme list
- confidence: sure

## Save preflight accepts two scales that the actual save rejects together
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: In a theme where two panel scales share a base seed, give the two scales different bases and save. The preflight accepts them in separate calls and lists no exception, but applyEdits sends both to one applyScaleEdits call, which detects the conflicting seed writes and saves neither. Preflight should identify the conflict and keep the rejected edit in the trial.
- evidence: read
- severity: medium
- size: function
- cause: preflight tests seed writes in separate transactions
- confidence: sure

## A commit in a second view turns the first view’s preview into committed data
- where: packages/forge/src/shell/cssVars/varsHistory.ts:141 (useVarsHistory)
- scenario: Mount the two views of one trial supported by useVarsEdits, start previewing token A in one, then commit token B in the other. The second view reads the persisted preview as its committed baseline and records it in its undo step. Canceling the first gesture then restores its old snapshot, erasing B while B’s step stays in history. Cancel should restore just A and keep B.
- evidence: read
- severity: medium
- size: design
- cause: preview bookkeeping is per view while preview values are shared
- confidence: sure

## The panel drops inherited axis values when preparing a save
- where: packages/forge/src/shell/cssVars/trialTheme.ts:62 (useTrialTheme)
- scenario: Add an emitting child theme that inherits weasel’s density axis and provides a density-specific font-size-md pin, as the shipped Win9x source does. Choose Roomy. Frame theme resolution uses the inherited axis, but the panel omits density from its selection. Its fallback resolves at the default density, and the save has no selection for the roomy branch. It should retain the inherited density choice.
- evidence: read
- severity: medium
- size: function
- cause: selection uses local axes instead of the merged axis definitions
- confidence: sure

## A parent save leaves a mounted child panel’s fallback token values stale
- where: packages/forge/src/shell/cssVars/useThemeTokens.ts:43 (useThemeTokens)
- scenario: Mount a child theme’s panel before its first frame report, then save a parent token from another trial. The parent’s generated definition changes, but the child snapshot and selection keep their identities. The child’s memo continues using the old parent values even if another prop rerenders the panel. The fallback should recompute when a definition in the chain changes.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/trialTheme.ts
- size: function
- cause: subscription and memo keys omit inherited definitions
- confidence: sure

## A scale reconstructed from a theme’s values can generate different steps
- where: packages/forge/src/shell/cssVars/themeScales.ts:92 (standingScale)
- scenario: Build an emitting child theme with no local font-size scale and pin its font sizes to 9, 10, 11, 12, 15 and 18px. The panel reads back a 12px base with weasel’s factors, which generate 8, 9, 10, 12, 15 and 18px. This fallback should fit the visible steps the same way it does for an unrecognized theme.
- evidence: read
- severity: low
- size: line
- cause: any definition suppresses refitting even when the scale lookup failed
- confidence: sure

## A save can treat an external rollback as the latest known definition
- where: packages/forge/src/shell/cssVars/trialTheme.ts:24 (isKnown)
- scenario: Save a token, then externally restore the original JSON while keeping the workshop open. A second save silently starts from the reverted file even though the panel is still based on the first save’s generated definition. It writes using the rollback’s fresh hash and loses the earlier edit. The external rollback should trigger the same reload notice as another external change.
- evidence: read
- severity: medium
- size: line
- cause: both the build snapshot and the latest written definition stay eligible
- confidence: sure

## The Save button advertises a preview that its click handler ignores
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:199 (useThemeSave)
- scenario: With no committed edits, hold a scale slider drag and activate Save by keyboard or a second pointer. The preview makes Save visible and enabled, but save reads the empty committed state and returns without feedback. The button and its exception list should be based on the same committed edits as the handler.
- evidence: read
- severity: low
- size: function
- cause: render and click preflight read different snapshots
- confidence: sure

## An in-flight save error is attached to edits made after the request began
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:219 (useThemeSave)
- scenario: Save an edit, undo it or replace it while the request is pending, and let the server return a conflict. The handler records the failure against the newer committed state, so the obsolete error appears and remains visible for that state. Failed save notices should be associated with the snapshot the save attempted.
- evidence: read
- severity: low
- size: line
- cause: the failure notice reads the state at completion
- confidence: sure

## Scale save preflight skips the pin removal that can refuse the save
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:109 (editsIn)
- scenario: Define a global space scale with a mode-specific pin on space-2, and open a trial whose mode global gives no known selection. Edit the scale. The preflight accepts it because its parameters have no mode dependency, but the save later refuses when unpinTokens needs the mode. The exception list should identify the refused scale before the click and allow unrelated token edits to save.
- evidence: read
- severity: low
- size: function
- cause: preflight checks scale parameters without attempting required pin removal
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

<!-- done: 11 findings, files read: 10 -->
