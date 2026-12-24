## Revealing a token can scroll the lab outside the CSS Vars list
- where: packages/forge/src/shell/cssVars/reveal.ts:73 (useRevealToken)
- scenario: Reveal a token while its sidebar sits partly outside an outer scroll viewport → scrollIntoView moves any outer scrollable ancestor needed to expose the row, shifting the lab along with the list. SectionJump confines the equivalent navigation to the list.
- evidence: read
- severity: low
- size: line
- cause: unrestricted ancestor scrolling
- confidence: likely

## Scrolling against the bottom leaves the jump bar on the old section
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:86 (SectionJump)
- scenario: Jump to the last section when the scroll range cannot bring it to the top, then keep wheeling down at the bottom → the wheel event clears the hold, but the clamped list produces no scroll event, so the last section stays lit instead of the section at the top. An unrelated later mutation can then change the indicator without any list movement.
- evidence: read
- severity: low
- size: function
- cause: releasing a jump does not refresh its indicator
- confidence: sure

## A previously saved step pin defeats a later scale save
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:115 (useThemeSave)
- scenario: Save a hand edit of a font-size step, creating a density-specific pin. Edit the font scale's base in the same density and save again → the trial previews the generated value for every step. Save excludes those steps from token edits and changes only the scale, so the existing pin still wins when the overrides are cleared. The previously pinned step returns to the old hand-edited value.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/saveTokens.ts
- size: design
- cause: scale save ignores existing pins over generated steps
- confidence: sure

## Changing a font scale rule writes it into every density
- where: packages/forge/src/shell/cssVars/saveScales.ts:136 (applyScaleEdits)
- scenario: In the comfortable density, switch the font scale from factors to step and save → the base write follows the comfortable seed branch, but the rule replacement changes the shared scale definition. Compact and roomy then generate different sizes even though the trial preview and save selection covered comfortable.
- evidence: read
- severity: medium
- size: design
- cause: rule replacement loses axis scope
- confidence: sure

## An undo shortcut can leave a preview with no way to cancel it
- where: packages/forge/src/shell/cssVars/varsHistory.ts:128 (useVarsHistory)
- scenario: With empty history, drag a scale thumb to preview new values and press Mod+Z while the panel has focus. The shortcut calls step even though Undo is disabled. It discards the preview's starting state, and history.undo has no entry to apply. Canceling the drag can no longer restore the full pre-drag snapshot.
- evidence: read
- severity: medium
- size: function
- cause: discarded preview snapshot on a no-op history step
- confidence: likely

## A pending save can recreate records for a closed trial
- where: packages/forge/src/shell/cssVars/varsHistory.ts:161 (useVarsHistory)
- scenario: Start a theme save, close the trial while the server is working, then let the save succeed. With no replacement view the old history calls the old persistence setters and writes override, scale and history records under the deleted trial ID. Closing a trial is supposed to remove its trial records.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: async save cleanup has no trial existence check
- confidence: sure

## An in-flight save can turn the next scale edit into token pins
- where: packages/forge/src/shell/cssVars/useThemeSave.ts:148 (useThemeSave)
- scenario: Start saving the font scale at base 15, then set it to 16 before the response. The xs step rounds to 12px at both bases. Cleanup drops that override because its string was saved, but keeps the new scale edit because its base differs. On the next save, unsavedScales rejects the scale because one step lacks an override, so the remaining changes become token pins and the base stays 15.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: function
- cause: cleanup equates unchanged generated strings with saved edit ownership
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

<!-- done: 7 findings, files read: 15 -->
