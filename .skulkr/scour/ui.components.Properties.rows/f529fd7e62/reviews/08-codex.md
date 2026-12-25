## An error on a bare field drops its enclosing field label
- where: packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)
- scenario: Put a bare property control inside a field that supplies its label and id, then add a row error. The error branch replaces the enclosing semantics object, so the control loses its inherited label and id exactly when its validation error appears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replaced field semantics
- confidence: sure

## Row help can stay open after focus moves to a reset or pin
- where: packages/ui/src/components/Properties/rowHelp.ts:94 (useRowHelp)
- scenario: Tab to an inline slider's editable readout, then Shift+Tab to the same row's reset or pin. The focusout handler keeps the tooltip or its pending timer because the destination is inside the row, and focusin ignores the reset or pin because it is in the label. The tooltip can then open while focus is already on the other button, or remain open alongside the reset tooltip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blur and focus use different eligibility checks
- confidence: sure

## Row help leaves its description on the previous tab stop
- where: packages/ui/src/components/Properties/rowHelp.ts:89 (useRowHelp)
- scenario: A custom row has two mounted inputs and switches which input participates in the tab order by changing only their tabIndex props. Help initially describes the first input. The observer sees neither tabIndex change, so the new tab stop receives no help description.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete mutation observation
- confidence: sure

## A collapsed subpanel leaves its description visible
- where: packages/ui/src/components/Properties/Subpanel.tsx:78 (Subpanel)
- scenario: Give a collapsible subpanel a description above its rows and close it. Only the row grid is hidden, so the description remains below the heading and outside the region identified by the disclosure's aria-controls.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/Subpanel.css
- size: function
- cause: description outside the folding region
- confidence: sure

## A row's disabled scope misses an editable control in its readout
- where: packages/ui/src/components/Properties/PropertyRow.tsx:176 (PropertyRow)
- scenario: Give a custom PropertyRow a kit input as its readout and disable the row. The readout dims with the label or the trailing wrapper, but the input remains focusable and editable. The hold provider wraps only children, even though the row treats the marked readout as a control for help and labeling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readout outside the control hold scope
- confidence: sure

## A color row's layout leaks into nested row labels
- where: packages/ui/src/components/Properties/PropertyRow.variants.css:17 (.rowColor .rowLabel)
- scenario: Put a custom editor containing a default inline PropertyRow in a color variant row. The outer color selector reaches through the editor to the inner label and resets its flex sizing to initial. The inner label then shrinks against its own control even though the inline layout reserves the label before sizing the field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descendant selector reaches unrelated labels
- confidence: sure

## A block row puts its readout beside the label at the right edge in RTL
- where: packages/ui/src/components/Properties/PropertyRow.css:108 (.readout)
- scenario: Render a stacked label and readout under dir="rtl". The flex line runs from the right, but margin-left:auto places the free space after both items on the left. The readout sits next to the label rather than at the opposite edge as it does in LTR.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical margin in a direction-sensitive flex line
- confidence: sure

## Textarea edits disagree with the documented Enter behavior
- where: packages/ui/src/components/Properties/fieldTypes.ts:150 (PropertyStringFieldProps)
- scenario: Use control="textarea" with settleWhenIdle={false}, type a line and press Enter. StringControl inserts a newline and continues the edit, while the public contract says Enter ends it. The single-line input in the same field kind settles on Enter. The contract needs to state how multiline entry differs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared edit documentation omits the multiline exception
- confidence: sure

## An off-grid stop can disagree with the linear slider thumb
- where: packages/ui/src/components/Properties/sliderScale.ts:35 (trackPlace)
- scenario: Use min=0, max=100, step=10 and stops={[45]}. A track move caught at 45 reports 45 and shows a mark there, but the linear native range cannot display an off-grid thumb value with step=10 and rounds it to 50. The scaled branch uses step="any" and explicitly preserves stops, so a stop is represented differently across tracks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: native step grid excludes declared stops
- confidence: sure

## A focused slider readout freezes its text before any edit
- where: packages/ui/src/components/Properties/useReadoutText.ts:71 (useReadoutText)
- scenario: Tab into a slider set to 30 and leave it focused without typing. If an external reset sets the value to 60, the thumb and accessible value move, but the focused box keeps displaying 30 until blur. The next arrow key also starts from the stale text although no draft was typed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: focus stores display text as a draft
- confidence: sure

## A disabled input can take the row help description from the reachable control
- where: packages/ui/src/components/Properties/rowHelp.ts:74 (useRowHelp)
- scenario: A custom row has a disabled input followed by an enabled input. Both have a tabIndex property of zero by default, so the disabled input is selected as the supposed first tab stop. Tabbing to the enabled input opens the visual tooltip, but that input lacks its accessible description.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tabIndex alone does not identify a focusable control
- confidence: sure

## Files read

packages/ui/src/components/Properties/PropertyReadout.stories.tsx
packages/ui/src/components/Properties/PropertyReadout.tsx
packages/ui/src/components/Properties/PropertyRow.auto.css
packages/ui/src/components/Properties/PropertyRow.css
packages/ui/src/components/Properties/PropertyRow.fit.css
packages/ui/src/components/Properties/PropertyRow.inline.css
packages/ui/src/components/Properties/PropertyRow.message.css
packages/ui/src/components/Properties/PropertyRow.stories.module.css
packages/ui/src/components/Properties/PropertyRow.stories.tsx
packages/ui/src/components/Properties/PropertyRow.tsx
packages/ui/src/components/Properties/PropertyRow.variants.css
packages/ui/src/components/Properties/ResetControl.css
packages/ui/src/components/Properties/ResetControl.tsx
packages/ui/src/components/Properties/RowScope.stories.tsx
packages/ui/src/components/Properties/Subpanel.css
packages/ui/src/components/Properties/Subpanel.stance.css
packages/ui/src/components/Properties/Subpanel.stories.module.css
packages/ui/src/components/Properties/Subpanel.stories.tsx
packages/ui/src/components/Properties/Subpanel.tsx
packages/ui/src/components/Properties/collapse.ts
packages/ui/src/components/Properties/family.css
packages/ui/src/components/Properties/fieldControls.tsx
packages/ui/src/components/Properties/fieldTypes.ts
packages/ui/src/components/Properties/index.ts
packages/ui/src/components/Properties/layouts.story.module.css
packages/ui/src/components/Properties/layouts.story.tsx
packages/ui/src/components/Properties/liveFields.story.tsx
packages/ui/src/components/Properties/metrics.ts
packages/ui/src/components/Properties/nameOf.ts
packages/ui/src/components/Properties/rowError.tsx
packages/ui/src/components/Properties/rowHelp.ts
packages/ui/src/components/Properties/rowScope.tsx
packages/ui/src/components/Properties/sliderScale.ts
packages/ui/src/components/Properties/sliderStops.ts
packages/ui/src/components/Properties/tails.story.tsx
packages/ui/src/components/Properties/unitAttach.css
packages/ui/src/components/Properties/unitSuffix.tsx
packages/ui/src/components/Properties/useReadoutText.ts
packages/ui/src/components/Properties/useSliderEdits.ts

<!-- done: 11 findings, files read: 39 -->
