## Closing a trial while CSS Vars is hidden leaves its save record behind
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)
- scenario: Start a save, hide CSS Vars with the header toggle, and close the trial before the request finishes. The component that prunes the closed trial's record has unmounted, so the response still stores a notice and committed state for that trial. Repeating this with the panel hidden at each close retains records until the panel mounts again. Cleanup should follow the trial's lifetime while the toggle is off too.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/cssVarsChrome.ts
- size: function
- cause: trial cleanup follows panel visibility
- confidence: sure

## A long list of unsaved edits can hide the editors needed to resolve them
- where: packages/forge/src/shell/cssVars/cssVars.css:25 (.fg-css-vars__controls)
- scenario: In a short undocked CSS Vars tile, leave several scale edits with reset steps so SaveRow lists each scale and its step names. As those messages wrap, the nonshrinking controls can take the entire tile height. The independently scrolling token list shrinks to zero and the user loses access to the controls for fixing the refused edits. The messages and editors should both remain reachable by scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded messages in the nonshrinking header
- confidence: sure

## A save notice survives a switch to a different variant of the same theme
- where: packages/forge/src/shell/cssVars/saveRecords.ts:41 (isCurrent)
- scenario: Save a font-size edit in Comfortable density, then switch the same trial to Compact. The save has cleared the overrides and the trial still has the same theme name and committed state, so the Compact panel displays the Comfortable save outcome. The notice should follow the selected axis values as well as the theme and edits it describes. The same mismatch can show an error for a branch that is irrelevant to the new selection.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: save record omits the axis selection
- confidence: sure

## A scale with a whitespace-padded seed reference renders but cannot be saved
- where: packages/forge/src/shell/cssVars/saveScales.ts:26 (SEED_REF)
- scenario: Define a font-size scale with a base of `" {seeds.ui-base} "` in the theme file. Theme derivation trims the string and reads the same density-specific seed as the unpadded spelling. Scale saving matches the untrimmed string, so an otherwise ordinary base edit is refused as having a base that is neither a number nor a seed. It should follow the same reference as derivation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: save and derivation parse seed references differently
- confidence: sure

## Switching to factors can produce a scale that disappears in another variant
- where: packages/forge/src/shell/cssVars/saveScales.ts:304 (applyScaleEdits)
- scenario: Use a linear scale with base 4 and step 2 whose `steps` lists two sizes in Compact and three in Comfortable. Apply a two-factor edit in Compact. The kind switch succeeds because the base and step are plain numbers, but the single two-factor list is written for every density. Derivation rejects the scale in Comfortable because it needs three factors. The save should refuse the switch or preserve a valid rule for each variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rule kind switch ignores variant step counts
- confidence: sure

## An override with a pasted priority is treated as applied after the frame drops it
- where: packages/forge/src/shell/cssVars/overrides.ts:20 (inForce)
- scenario: Paste `#f00 !important` from a CSS declaration into a token's value field. The balanced string passes the safety predicate, so the panel considers it in force and the theme-save path treats it as eligible. The frame passes the full string as the value to CSSOM setProperty, which requires priority as a separate argument and rejects the value. The panel and save eligibility should reflect what the frame actually accepted.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts
- size: function
- cause: lexical safety is used as a substitute for CSSOM acceptance
- confidence: sure

## A base edit can change another variant when only the scale's steps vary
- where: packages/forge/src/shell/cssVars/saveScales.ts:277 (applyScaleEdits)
- scenario: Define a linear scale with Compact steps `['sm', 'md']`, Comfortable steps `['md', 'lg']`, and a common base and step. Save a base change from Compact with the rule unchanged. The save discovers no axes in either numeric parameter and changes the shared base, changing the Comfortable `md` and `lg` too. The axis already gives the scale a different set of steps, so the base edit should preserve the other variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis isolation considers numeric parameters only
- confidence: sure

## Files read

packages/forge/src/shell/cssVars/CssVarsPanel.tsx
packages/forge/src/shell/cssVars/SectionJump.tsx
packages/forge/src/shell/cssVars/changedOverrides.ts
packages/forge/src/shell/cssVars/cssVars.css
packages/forge/src/shell/cssVars/cssVarsChrome.ts
packages/forge/src/shell/cssVars/overrides.ts
packages/forge/src/shell/cssVars/reveal.ts
packages/forge/src/shell/cssVars/saveRecords.ts
packages/forge/src/shell/cssVars/saveScales.ts

<!-- done: 7 findings, files read: 9 -->
