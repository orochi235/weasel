## Save diagnostics can squeeze the token list out of the panel
- where: packages/forge/src/shell/cssVars/cssVars.css:25 (`.fg-css-vars__controls`)
- scenario: In a short docked or torn-out panel, enter invalid values in several theme variables. SaveRow lists their names in the nonshrinking controls, where they can wrap into more lines than the panel is tall. The only scrolling region, the token list, shrinks to zero. The user should still be able to scroll to the fields and correct those values.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: function
- cause: unbounded diagnostics outside the scroll region
- confidence: likely

## Closing a trial with CSS Vars hidden leaves its save record in memory
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)
- scenario: Open two trials, save a theme edit in one, toggle CSS Vars off, then close that trial. The only call to keepSavesOf is in the unmounted panel, so the closed trial's record remains in the module map until CSS Vars is opened again. If the request is still in flight it can also write a completion record after the trial closes.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/cssVarsChrome.ts
- size: function
- cause: trial cleanup tied to panel visibility
- confidence: sure

## One workshop can delete another workshop's save record
- where: packages/forge/src/shell/cssVars/saveRecords.ts:50 (keepSavesOf)
- scenario: Mount two Workshop instances with independent storage and trial lists. Start a save in A, then open CSS Vars in B before A's request returns. B prunes the shared records map using only its own IDs. A loses its in-flight guard and its eventual result has no record to update.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: process-wide records pruned by one lab's trial list
- confidence: sure

## The shell treats a pasted priority suffix as an applied override
- where: packages/forge/src/shell/cssVars/overrides.ts:19 (inForce)
- scenario: Paste a declaration value such as `#f00 !important` into a theme color field. isSafeOverride accepts it and the shell treats it as in force. The frame passes the entire string to CSSStyleDeclaration.setProperty as the value, so CSSOM rejects the priority suffix and the frame retains the theme color. Save eligibility and the override lookup should agree with what the frame declares.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: safety check used as a CSSOM acceptance check
- confidence: likely

## A loupe reveal can open the wrong trial's variables
- where: packages/forge/src/shell/cssVars/reveal.ts:15 (revealVar)
- scenario: With trials A and B open, leave focus on A and aim a loupe's reticle into B. Click a token link for B's sampled color. The reveal carries only the property name, so FocusedCssVars searches A and either highlights A's value or drops a property that only B reports.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/cssVarsChrome.ts
- size: design
- cause: request omits source trial identity
- confidence: sure

## Spaces around a seed reference make a working scale unsavable
- where: packages/forge/src/shell/cssVars/saveScales.ts:71 (requireSlot)
- scenario: Author a theme scale with `base: " {seeds.ui-base} "`. The theme engine's settle trims the string and derives the scale correctly. The save reader matches the untrimmed string, so scaleAt falls back to display inference and applying an edit reports that the base is neither a number nor a seed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: authoring and save readers normalize references differently
- confidence: sure

## Changing rule kind can produce a scale with the wrong number of factors
- where: packages/forge/src/shell/cssVars/saveScales.ts:305 (applyScaleEdits)
- scenario: Give a linear scale six steps at comfortable density and five at compact density, using the supported per-axis steps list with a shared base and step. Convert it to factors from comfortable density. The save path swaps in six factors for every density and reports success from applyScaleEdits. The engine then cannot generate the scale at compact density because it requires one factor per step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rule replacement skips validation against axis-dependent step lists
- confidence: sure

## Scale saves can assign the trial's values to different step names
- where: packages/forge/src/shell/cssVars/saveScales.ts:276 (applyScaleEdits)
- scenario: Use a custom theme that reverses the order of the standard space scale's steps but keeps its linear rule. Edit the scale from CSS Vars. The panel generates overrides in the default theme's step order, and save accepts the base and step against the custom definition without checking step identity and order. The regenerated values appear under different names when the trial's overrides are cleared.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: design
- cause: preview and save use different ordered step lists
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

<!-- done: 8 findings, files read: 9 -->
