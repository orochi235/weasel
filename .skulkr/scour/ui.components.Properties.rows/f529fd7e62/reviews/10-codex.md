## Showing a bare control error drops its enclosing field semantics
- where: packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)
- scenario: A bare control inherits its label and id from an enclosing field. When validation adds an error, its scope replaces the enclosing semantics with only the error, so the control loses its accessible name and label association while invalid.
- evidence: read
- severity: medium
- size: line
- cause: error scope replaces inherited semantics
- confidence: sure

## Row help stays pending when focus moves to the row's own reset
- where: packages/ui/src/components/Properties/rowHelp.ts:99 (useRowHelp)
- scenario: Focus a described control and move to its sibling reset button before the help delay expires. The blur stays inside the row and the reset's focus is excluded, so the timer can open control help while the reset has focus.
- evidence: read
- severity: low
- size: function
- cause: focus exit tests physical containment only
- confidence: sure

## Row help does not follow changes to the control's tab stop
- where: packages/ui/src/components/Properties/rowHelp.ts:89 (useRowHelp)
- scenario: A custom row switches which of two existing buttons is tabbable by updating their tabIndex values. The help description stays on the old button because the observer watches neither tabIndex nor any other mutation this update produces.
- evidence: read
- severity: low
- size: line
- cause: incomplete observer attribute filter
- confidence: sure

## Three-state boolean props allow a clear callback the chosen control can never call
- where: packages/ui/src/components/Properties/fieldTypes.ts:65 (PropertyBooleanFieldProps)
- scenario: A consumer changes a clearable checkbox to a switch or toggle while retaining onClear. The assignment typechecks, but the field can no longer return to unset through its control. The documented checkbox-only callback should be rejected on the other variants.
- evidence: read
- severity: low
- size: design
- cause: checkbox-only option shared by every variant
- confidence: sure

## Row help can describe a disabled button instead of the tabbable control
- where: packages/ui/src/components/Properties/rowHelp.ts:72 (useRowHelp)
- scenario: A custom group row with help renders a disabled native button before an enabled one. The disabled button still has a nonnegative tabIndex property, so it gets the description and the enabled button reached by Tab does not.
- evidence: read
- severity: low
- size: function
- cause: tabIndex alone does not identify tabbable controls
- confidence: sure

## Textarea Enter behavior contradicts the text field edit contract
- where: packages/ui/src/components/Properties/fieldTypes.ts:152 (PropertyStringFieldProps)
- scenario: A consumer sets control to textarea and relies on the documented Enter commit. Enter inserts a newline and leaves the edit open because the textarea only delegates key handling to the draft's Escape handler. The contract should distinguish multiline editing from the single-line Enter shortcut.
- evidence: read
- severity: low
- size: line
- cause: single-line key contract documented for both controls
- confidence: sure

## Read-only typed numbers use a formatter their editable control ignores
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)
- scenario: A number field with control input, value 12, a decimal display, and a retained slider format returning 'one dozen' shows the decimal while editable. Switching readOnly on shows 'one dozen' despite format being documented as slider-only and the readout promising the editable field's text.
- evidence: read
- severity: low
- size: line
- cause: slider-specific formatting applied to typed number readouts
- confidence: sure

## Color row layout rules reach labels inside nested rows
- where: packages/ui/src/components/Properties/PropertyRow.variants.css:17 (rowColor label selector)
- scenario: A custom color-variant row groups a nested standard inline row in its children. The nested row's label receives the outer color row's flex reset and grid alignment, so it can shrink alongside its control instead of retaining the standard inline label sizing.
- evidence: read
- severity: low
- size: line
- cause: descendant selector styles nested row labels
- confidence: likely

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

<!-- done: 8 findings, files read: 39 -->
