## A commit-only mixed slider keeps its mixed presentation during a drag
- where: packages/ui/src/components/Properties/useSliderEdits.ts:35 (useSliderEdits)
- scenario: Drag a mixed numeric slider whose caller supplies only onChange. The hook publishes the local draft number but leaves mixed true, so downstream readers still treat the value as unknown. The drag should display the draft, as it does for an unset field.
- evidence: read
- severity: medium
- size: line
- cause: draft overrides unset only
- confidence: likely

## Moving focus from a field to its reset keeps the field help active
- where: packages/ui/src/components/Properties/rowHelp.ts:100 (useRowHelp)
- scenario: Shift-Tab from a described field to its reset button. Because the reset is inside the row, focusout leaves the tooltip open or its timer pending. Focusin then ignores the reset as row-owned, so field help can pop up while the reset has focus and offers its own tooltip.
- evidence: read
- severity: low
- size: function
- cause: focusout checks containment without checking control eligibility
- confidence: sure

## A bare row error strips the enclosing field's accessible name
- where: packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)
- scenario: Put a bare property field inside a labelled FieldScope, then give it a validation error. The local scope contains only invalid and describedBy, so the control loses inherited label and id when the error appears. It should retain its name and expose the error alongside any inherited description.
- evidence: read
- severity: medium
- size: function
- cause: error scope replaces inherited field semantics
- confidence: sure

## A collapsed subpanel leaves its description visible
- where: packages/ui/src/components/Properties/Subpanel.tsx:78 (Subpanel)
- scenario: Give a collapsible subpanel a description and close it. The explanatory note remains below the heading while the rows disappear. The twisty's aria-controls also excludes the note, even though the prop describes it as content above the rows.
- evidence: read
- severity: low
- size: function
- cause: description outside the collapsible body
- confidence: sure

## A color row can place its readout before its swatch
- where: packages/ui/src/components/Properties/PropertyRow.variants.css:15 (color grid)
- scenario: Give an inline color row a readout and a native color input, as in the Variants story with a readout added. The label and swatch occupy both cells of the first row, so the unpositioned readout auto-places at the start of the next row rather than at the end beside the swatch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.tsx
- size: design
- cause: trailing readout has no color grid placement
- confidence: sure

## Row help can describe a disabled control instead of the tab stop
- where: packages/ui/src/components/Properties/rowHelp.ts:72 (useRowHelp)
- scenario: In a custom row, put a disabled native button before an enabled input. The disabled button still has tabIndex zero as a DOM property, so it gets the description ID while Tab reaches the input with no description. Changing which control is disabled also does not trigger the observer.
- evidence: read
- severity: medium
- size: function
- cause: tabIndex alone does not identify focusable controls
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
<!-- done: 6 findings, files read: 39 -->
