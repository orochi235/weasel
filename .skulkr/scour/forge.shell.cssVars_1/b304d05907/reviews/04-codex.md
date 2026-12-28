## Save records accumulate when trials close with CSS Vars hidden

- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)
- scenario: Save several trials, toggle CSS Vars off, then close those trials. Their records and committed edit snapshots stay in the module map until the panel next mounts. A save that finishes while hidden can also publish an outcome for a trial that has already closed.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: trial cleanup depends on a mounted contribution body
- confidence: sure

## Save notices can follow a trial to a different axis selection

- where: packages/forge/src/shell/cssVars/saveRecords.ts:41 (isCurrent)
- scenario: Save a compact font scale, then switch the same trial to the comfortable density. The save record still matches the theme name and committed edit state, so the comfortable panel shows the compact save outcome. The same happens when changing density while a save is in flight. The notice should be tied to the axis selection the request wrote.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: save record omits the axis selection
- confidence: sure

## A long save explanation can crowd out the entire variable list

- where: packages/forge/src/shell/cssVars/cssVars.css:25 (.fg-css-vars__controls)
- scenario: On a short docked or torn-out panel, leave several edits unsavable so SaveRow renders a multiline list of names and reasons. The nonshrinking controls can take more than the panel height and reduce the only scrolling region to zero height. The user needs to reach that region to correct the edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded content in a fixed-size panel above its scroll region
- confidence: likely

## A reveal leaves the folded CSS Vars pane closed

- where: packages/forge/src/shell/cssVars/cssVarsChrome.ts:30 (CssVarsChrome)
- scenario: Enable CSS Vars, fold its outer aside section by clicking its title, then click a Token readout link. The reveal only sets the header toggle to true, which it already is, while the aside retains its independent fold state. The vars panel stays unmounted until the user manually unfolds it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/LabChrome.tsx
- size: design
- cause: reveal opens the contribution without opening its containing section
- confidence: sure

## A spaces-only edit does not display as unset

- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:114 (TrialVarsPanel)
- scenario: Replace a color text field's value with a single space and blur it. The frame and Save to theme treat the override as unset, but the panel passes the raw space to TokenPanel. The textbox shows a blank value without the unset placeholder and the row lacks its unset state. An empty edit and a spaces-only edit should both show unset after blur.
- evidence: read
- severity: low
- fix:
- size: line
- cause: panel forwards whitespace that the override contract treats as empty
- confidence: sure

## Scale saves reject whitespace around seed references the theme engine resolves

- where: packages/forge/src/shell/cssVars/saveScales.ts:71 (requireSlot)
- scenario: In weasel's font-size definition, format the base as " {seeds.ui-base} " with surrounding spaces. The theme engine trims the string before resolving it, so the scale still renders at its normal base for each density. Editing its base in CSS Vars is refused because the saver matches the untrimmed string. The save should update the selected density's seed as it does with the unpadded reference.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scale saver and theme engine parse seed references differently
- confidence: sure

## Editing a scale changes other axis variants when only its step names vary

- where: packages/forge/src/shell/cssVars/saveScales.ts:277 (applyScaleEdits)
- scenario: Define a linear scale with base 4, step 2, and steps that branch on density, with compact using ["1", "2"] and comfortable using ["2", "3"]. Apply the same kind of scale edit used by saveScales.test.ts at compact, changing the base to 6. The save writes the shared base even though the scale has a distinct comfortable variant, changing its values from 4px and 6px to 6px and 8px. The edit should preserve the other variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis isolation only examines the base and rule
- confidence: sure

## Revealing a token in one workshop opens the CSS Vars panels of other workshops

- where: packages/forge/src/shell/cssVars/reveal.ts:15 (revealVar)
- scenario: Mount two Workshop instances in separate containers with separate storage. Click a Token readout link in the first. The module-level emitter delivers the name to both instances' CssVarsChrome subscriptions, so both panels open and both can highlight the same manifest token in their respective focused trials. The request belongs to the workshop that contains the link.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/cssVarsChrome.ts, packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/loupe/readouts.tsx
- size: design
- cause: reveal requests have no workshop scope
- confidence: sure

## Opening CSS Vars in another workshop can erase an in-flight save record

- where: packages/forge/src/shell/cssVars/saveRecords.ts:50 (keepSavesOf)
- scenario: Mount two Workshop instances with separate storage, start a save in the first, and open CSS Vars in the second while the request is pending. The second panel passes only its own open trial IDs to the global pruning function. This removes the first panel's saving record, re-enables its Save button, and causes a later response to be discarded or published over a second save's record.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/useThemeSave.ts
- size: design
- cause: a workshop's trial list prunes records across all workshops
- confidence: sure

## Branching a scale drops values for inherited axis choices

- where: packages/forge/src/shell/cssVars/saveScales.ts:111 (branchOver)
- scenario: Extend weasel in a child theme that declares only a new density value, tight, and defines its font-size base by density with branches for tight and the inherited compact, comfortable, and roomy values. Save a factor edit for tight while the original factors are shared. The generated factor branch gets only tight because the writer enumerates the child's local axis values. Deriving the edited theme at an inherited density then has no factors branch, where it previously had the shared list.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useThemeSave.ts
- size: function
- cause: branch construction enumerates local axes instead of merged axes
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
