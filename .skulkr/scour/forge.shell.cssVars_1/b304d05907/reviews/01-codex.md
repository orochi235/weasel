## Closing a trial with CSS Vars hidden leaves its save record behind
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)
- scenario: Save an edit, hide CSS Vars, then close the trial while the panel is hidden. The component that prunes trial save records is unmounted, so the closed trial's record and committed edits remain in the module map until CSS Vars is shown again. Repeating this with new trials leaves records for trials that have already closed.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/cssVarsChrome.ts
- size: function
- cause: trial lifetime cleanup tied to panel visibility
- confidence: sure

## Save notices survive a change of axis selection
- where: packages/forge/src/shell/cssVars/saveRecords.ts:41 (isCurrent)
- scenario: Save a density-dependent edit in Compact, then switch the same trial to Roomy. A save notice can still describe the Compact save because the theme name and settled edits match, even though the selected file branch changed. An error for the previous selection can likewise remain after changing to a selection that can save.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: save identity omits axis selection
- confidence: sure

## A pending reveal can outlive the focused trial and open on another one
- where: packages/forge/src/shell/cssVars/reveal.ts:12 (pending)
- scenario: Request a lens token while the focused trial is waiting for its variable report, then focus a different trial before it arrives. The new panel replays the bare token name from the module and either marks the same-named token in the new trial or consumes the request when that trial reports. Returning to the original trial no longer reveals the requested token there.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/loupe/readouts.tsx
- size: design
- cause: reveal requests lack trial identity
- confidence: sure

## A token reveal leaves a folded CSS Vars section closed
- where: packages/forge/src/shell/cssVars/cssVarsChrome.ts:30 (CssVarsChrome)
- scenario: Show CSS Vars, fold its outer sidebar section by clicking its title, then click a token link in the lens readout. The reveal only sets the visibility toggle, which is already true. The sidebar's independent persisted fold remains closed and its body stays unmounted, so the token does not appear until the user manually unfolds the section.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/LabChrome.tsx
- size: design
- cause: reveal updates visibility without opening the sidebar fold
- confidence: sure

## Save messages can consume the entire scrollable token viewport
- where: packages/forge/src/shell/cssVars/cssVars.css:25 (.fg-css-vars__controls)
- scenario: In a short sidebar pane or torn-out tile, make a scale edit and reset one generated step so SaveRow displays its left-out explanation with the remaining token names. The controls cannot shrink, and their wrapped message can take the full available height. The token list shrinks to zero, so the user cannot scroll to the controls needed to repair the edit. Scrolling the outer sidebar body can expose the message overflow but cannot give the token list height.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unbounded fixed controls compete with a zero-minimum token viewport
- confidence: sure

## The scale saver rejects whitespace around a seed reference the engine accepts
- where: packages/forge/src/shell/cssVars/saveScales.ts:71 (requireSlot)
- scenario: Author a scale with base " {seeds.ui-base} " and a numeric ui-base seed. The theme engine's settle trims the string and derives the scale. The panel's scale reader loses the authored parameters and saving the edited scale fails with a message that the base is neither a number nor a seed.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: save-side seed parsing differs from the theme engine
- confidence: sure

## A scale edit spills into variants whose step list differs
- where: packages/forge/src/shell/cssVars/saveScales.ts:277 (applyScaleEdits)
- scenario: Define the spacing scale with its normal steps in Comfortable and a shorter steps array in Compact, with the same literal base and linear step for both. Adjust the base in Comfortable. The edit treats the scale as axis-invariant because it only inspects the base and rule, then overwrites both variants' values. Changing to factors can also install Comfortable's factor count for Compact and make that variant fail generation.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: isolation and rule-kind checks omit the axes of steps
- confidence: sure

## An unchanged rule on axis-dependent steps is treated as a rule replacement
- where: packages/forge/src/shell/cssVars/saveScales.ts:237 (generated)
- scenario: In a scale whose steps are chosen by axis, switch the rule in the editor to an equivalent kind for the displayed variant, such as a two-step linear 4px/8px scale to factors [1, 2]. The saver never compares the selected step list because it only reads raw array steps, so it tries to replace the rule kind. With an axis-varying base this rejects an edit whose generated values can be saved while preserving the authored rule, the same case supported for literal steps.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: equivalence check skips settling the step list
- confidence: sure

## Adding a scale branch drops axis values inherited from the parent theme
- where: packages/forge/src/shell/cssVars/saveScales.ts:111 (branchOver)
- scenario: A child theme extends a theme with light and dark mode, declares its own default and dark mode entry, and defines a scale whose base gives numbers for both modes. Change its previously constant rule in Dark. The engine merges both themes' axis values, but the saver enumerates only the child's locally declared dark value when branching the rule, so the generated definition has no rule value for Light.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/trialTheme.ts, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: branching enumerates local axes instead of effective axes
- confidence: sure

## An override with an inline important flag is treated as in force after the browser drops it
- where: packages/forge/src/shell/cssVars/overrides.ts:19 (inForce)
- scenario: Paste `#f00 !important` into a theme token's value field. The safety check accepts it and the shell counts it as active and eligible for saving. The frame passes the entire string as the CSSOM setProperty value without a separate priority, so CSSOM drops the declaration. The trial continues showing its previous value while the saver handles the pasted string as a value the trial took.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: shell uses the safety filter as a proxy for CSSOM acceptance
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

<!-- done: 10 findings, files read: 9 -->
