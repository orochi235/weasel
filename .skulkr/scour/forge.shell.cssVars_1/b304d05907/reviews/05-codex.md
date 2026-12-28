## Closing a trial while CSS Vars is hidden leaves its save record behind
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)
- scenario: Save a trial, toggle CSS Vars off, then close the trial. The only pruning effect was unmounted by the toggle, so the module map retains the closed trial’s save record until CSS Vars is opened again. Repeating this with the panel hidden after the last save can also leave an in-flight record available to a completion after the trial closes.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/cssVarsChrome.ts
- size: function
- cause: save record cleanup tied to panel visibility
- confidence: sure

## Save notices survive a change to the axis branch shown by the trial
- where: packages/forge/src/shell/cssVars/saveRecords.ts:41 (isCurrent)
- scenario: Save an edit at Comfortable density, then switch the same trial to Compact. The theme name and committed edit state are identical, so the old success notice remains current while the panel is showing a different branch. The same issue can leave a refusal from an earlier branch visible after switching to one where the edit is savable.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: notice identity omits axis selection
- confidence: sure

## Revealing a token leaves a folded CSS Vars sidebar section closed
- where: packages/forge/src/shell/cssVars/cssVarsChrome.ts:30 (CssVarsChrome)
- scenario: Open CSS Vars with the header toggle, fold its sidebar section by clicking the section title, then click a token link in a lens. The reveal sets the already-true visibility flag. Labkit tracks section collapse independently and keeps the panel body unmounted, so the token appears only if the user manually unfolds the section.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal opens the contribution without expanding its section
- confidence: sure

## A lens token link can reveal the token in a different trial
- where: packages/forge/src/shell/cssVars/reveal.ts:15 (revealVar)
- scenario: Open two trials, put a lens reticle over the first trial, and focus the second before clicking the lens's token link. The lens reads the first trial, but its link sends only the property name. The CSS Vars contribution uses the focused trial, so a shared theme token highlights the second trial's value and edits there.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: reveal request omits the trial under the lens
- confidence: likely

## Overrides with a pasted priority suffix are treated as active after the frame drops them
- where: packages/forge/src/shell/cssVars/overrides.ts:19 (inForce)
- scenario: Paste `12px !important` into a theme dimension field. The safety check accepts it, but the frame passes the whole string as the value to CSSOM setProperty without a separate priority, so the declaration is dropped. The panel still counts the override as in force for scale calculations and when deciding which edits can be saved.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/frame/safeOverride.ts
- size: function
- cause: safety check used as a CSS parsing check
- confidence: sure

## Save resolves whitespace-padded seed references differently from theme derivation
- where: packages/forge/src/shell/cssVars/saveScales.ts:71 (requireSlot)
- scenario: Define the font-size base as `" {seeds.ui-base} "` in a theme file. Theme derivation trims the string before resolving the seed, so the font-size scale renders correctly. Editing that scale and trying to save fails because the save path checks the untrimmed string and reports that the base is not a number or seed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate seed-reference parsing without normalization
- confidence: sure

## Saving a scale with axis-specific steps can rewrite a different set of tokens
- where: packages/forge/src/shell/cssVars/saveScales.ts:277 (applyScaleEdits)
- scenario: Configure the recognized space scale so Comfortable uses its usual steps and Compact uses a shorter step list via `steps.by: density`, keeping a literal base and linear step. In Comfortable, switch to factors and save. The save checks only base and rule branching, so it installs the Comfortable factor list for Compact too. Compact cannot derive a scale with a different number of factors than steps. Saving a base edit without switching rule kind also changes Compact's distinct steps silently.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/themeScales.ts
- size: function
- cause: steps omitted from scale save's axis and compatibility checks
- confidence: sure

## A long list of unsaved edits can make the token list inaccessible
- where: packages/forge/src/shell/cssVars/cssVars.css:25 (CSS Vars controls and list layout)
- scenario: Narrow or shorten the panel, then leave enough invalid or unsavable edits for the save notice to wrap past the panel height. The controls use `flex: none` and have no height cap, so the flex layout assigns zero height to the only scrolling token list. Scrolling the outer host can expose the rest of the notice but gives the token list no viewport, leaving the user unable to fix the entries from the panel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded controls take all available height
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
