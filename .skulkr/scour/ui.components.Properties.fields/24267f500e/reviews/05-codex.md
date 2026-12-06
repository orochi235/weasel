## The alignment comparison never puts alpha and plain swatches on the same grid row
- where: packages/ui/src/components/Properties/Properties.metrics.stories.tsx:28 (Palette)
- scenario: Open Align and compare the Shadow swatch with Highlight. The story explicitly packs every field full-width, so the swatches have separate grid rows and cannot show whether the alpha track changes alignment with a swatch beside it. Use a paired sample for that part of the comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one-up packing in an example that relies on pairing
- confidence: sure

## Changing story args resets the edited Cells values
- where: packages/ui/src/components/Properties/PropertyControl.stories.tsx:20 (Cells)
- scenario: Set Size to 75, then toggle the story's disabled arg to see how that value looks while disabled. The render function creates a new Line component type, so React remounts it and the size returns to 40.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful component declared inside the story render
- confidence: sure

## PropertyField drops the row's mixed state
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Render a mixed Radius for a multiselection. The number control shows its mixed presentation, but the label keeps its ordinary or changed color because the row never receives mixed, even though PropertyRow has a warning-color state for this exact case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed forwarded only to the control
- confidence: sure

## Sliders drop field callbacks and parsing options from their editable readout
- where: packages/ui/src/components/Properties/PropertyField.tsx:98 (PropertyField)
- scenario: Use a numeric slider with unit="cm", accepts={{ cm: 1, mm: 0.1 }}, and onCancel. Typing 15mm into the readout cannot use the supplied conversion, and Escape discards the draft without notifying onCancel. NumberInput passes these options to UnitField; the slider path uses an editable readout that receives neither.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: separate slider readout drops typed-edit props
- confidence: sure

## Toggling story args erases the callback demonstration's counters
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:171 (LiveAndCommitted)
- scenario: Drag Samples or edit Title so the two counters differ, then change a story arg such as disabled. Render creates a fresh Split type, so it remounts and the counters and values reset. The same local-component pattern resets ColorAlpha and UnitsChoicesAlpha.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful components declared inside story renders
- confidence: sure

## A group's spacing override leaves its controls at the enclosing list's dimensions
- where: packages/ui/src/components/Properties/PropertyGroup.css:22 (.groupBody)
- scenario: Render a loose PropertyGroup in a tight PropertyList. The group gets loose grid gaps, but fields inside it still get tight height and horizontal padding. The list computes --wzl-field-h and --wzl-field-pad-x from the tight tokens on itself and descendants inherit those resolved values. The group body never rebinds them to its local spacing tokens.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited computed field aliases
- confidence: sure

## A group renders an empty note for a conditional description
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Pass description={showHelp && 'Choose a radius.'} with showHelp false, or pass null. The component still creates a paragraph with the note's bottom margin, leaving a blank gap for an absent note.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description presence check misses empty React nodes
- confidence: sure

## The HeaderSlots remove buttons leave the groups in place
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:107 (HeaderSlots)
- scenario: Activate Remove Glow. The story renders the two groups from a fixed array and the button has no removal handler, so the keyboard- and pointer-accessible action leaves Glow in the list.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remove action displayed without a handler
- confidence: sure

## The auto readout story renders a pin button that cannot pin the value
- where: packages/ui/src/components/Properties/PropertyAutoReadout.stories.tsx:16 (Default)
- scenario: Activate Pin Count with Enter or a click. RowScope stays auto because it receives a hard-coded true value and an empty callback. The button never changes its pressed state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interactive auto toggle wired to fixed state
- confidence: sure

## Editable unset fields can display a value as if it were chosen
- where: packages/ui/src/components/Properties/PropertyField.tsx:79 (PropertyField)
- scenario: Pass a resolved fallback value of 12 with unset to a Radius field. In editable mode the input displays 12 as an ordinary value, or the slider shows it with an editable readout. Switch to readOnly with the same value and unset flag and it shows a dash. PropertyField's ordinary and slider routes forward the fallback to controls that test mixed and value but ignore unset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: number editors ignore the unset flag when deciding whether a value is known
- confidence: sure

## Changing story args resets the controlled collapse example
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:46 (Collapsible)
- scenario: Expand Bevel and then change the story's twisty arg. The controlled Bevel returns to collapsed because React remounts Sections, which the story redefines each time it renders. The uncontrolled Aqua also loses any change made through its twisty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful component declared inside the story render
- confidence: sure

## A dismissed hover tooltip can reopen from a pending keyboard focus timer
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:53 (PropertyHelp)
- scenario: Tab into a row's control, hover its bare label before the focus delay expires, then press Escape while the help is open. Escape closes the hover tooltip but leaves the previously scheduled focus open active. The tooltip reappears when the timer fires without any new hover or focus.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/rowHelp.ts
- size: function
- cause: dismissal does not cancel the pending focus open
- confidence: sure

## The help stories let the accessible label diverge from the visible label
- where: packages/ui/src/components/Properties/PropertyHelp.stories.tsx:15 (Default, Auto)
- scenario: Set the label arg to Width. The preview still shows Corner radius, but the focusable help button announces About Width. Both stories hard-code their visible children while forwarding the editable label to PropertyHelp.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicated label source
- confidence: sure

## Files read

packages/ui/src/components/Properties/Properties.metrics.stories.tsx
packages/ui/src/components/Properties/Properties.module.css
packages/ui/src/components/Properties/PropertyAutoReadout.stories.tsx
packages/ui/src/components/Properties/PropertyAutoReadout.tsx
packages/ui/src/components/Properties/PropertyCaption.tsx
packages/ui/src/components/Properties/PropertyControl.stories.tsx
packages/ui/src/components/Properties/PropertyField.stories.module.css
packages/ui/src/components/Properties/PropertyField.stories.tsx
packages/ui/src/components/Properties/PropertyField.tsx
packages/ui/src/components/Properties/PropertyGroup.css
packages/ui/src/components/Properties/PropertyGroup.stories.tsx
packages/ui/src/components/Properties/PropertyGroup.tsx
packages/ui/src/components/Properties/PropertyHelp.module.css
packages/ui/src/components/Properties/PropertyHelp.stories.tsx
packages/ui/src/components/Properties/PropertyHelp.tsx

<!-- done: 13 findings, files read: 15 -->
