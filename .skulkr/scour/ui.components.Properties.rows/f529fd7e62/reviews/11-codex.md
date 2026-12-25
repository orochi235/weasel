## Row help can open after keyboard focus has already moved to Reset
- where: packages/ui/src/components/Properties/rowHelp.ts:99 (useRowHelp)
- scenario: Tab to a described control and Shift+Tab to the same row's Reset before 600 ms elapse → focusout keeps the pending wait because Reset is inside the row, and focusin ignores Reset because it belongs to the label. The control help opens while the Reset tooltip is active.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/rowHelp.ts
- size: function
- cause: focusout preserves waits for excluded controls
- confidence: sure

## A disabled first control can take the description away from the row's tab stop
- where: packages/ui/src/components/Properties/rowHelp.ts:72 (useRowHelp)
- scenario: A custom PropertyRow with a disabled native input followed by an enabled one gives the shared help description to the disabled input, whose DOM tabIndex still reads 0. Tabbing to the enabled input opens the help visually but the focused input lacks the description.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/rowHelp.ts
- size: function
- cause: tabIndex used without testing effective focusability
- confidence: sure

## Textarea Enter inserts a newline without settling the documented edit
- where: packages/ui/src/components/Properties/fieldControls.tsx:169 (StringControl)
- scenario: Edit a Notes field with control="textarea" and settleWhenIdle={false}, then press Enter → the draft handler only handles Escape and the browser inserts a newline. The field's shared string contract says Enter commits. The API needs to express the multiline commit gesture or implement the stated one.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/fieldTypes.ts
- size: line
- cause: single-line commit contract shared with textarea
- confidence: sure

## Bare validation errors erase the enclosing field's accessible name
- where: packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)
- scenario: A bare control takes its name and id from a surrounding FieldScope. When validation supplies an error, BareRow replaces the scope with only its own description and invalid flag. The control loses the surrounding label association and any existing description until the error clears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/rowError.tsx
- size: line
- cause: field semantics replaced instead of merged
- confidence: sure

## A disabled custom row leaves its editable readout live
- where: packages/ui/src/components/Properties/PropertyRow.tsx:179 (PropertyRow)
- scenario: A consumer supplies a kit input in the readout slot and disables the row with its default holds setting. The children enter the disabled scope, but the readout stays outside it in either layout. The visibly dimmed readout can still receive focus and change the value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyRow.tsx
- size: function
- cause: readout omitted from the control hold scope
- confidence: sure

## A block readout crowds its label in right-to-left panels
- where: packages/ui/src/components/Properties/PropertyRow.css:108 (.readout)
- scenario: Render the Tempo readout story inside an Arabic or Hebrew panel with dir="rtl". The label starts at the right and its readout follows, but the physical left auto margin absorbs the room after the readout, leaving it beside the label instead of at the row's opposite edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.css
- size: line
- cause: physical auto margin on a direction-sensitive flex line
- confidence: sure

## A color row applies its grid label placement to rows nested inside its control
- where: packages/ui/src/components/Properties/PropertyRow.variants.css:17 (.rowColor .rowLabel)
- scenario: A custom color-variant row wraps an editor containing a block PropertyRow. The outer selector also sets grid placement and align-self on the inner label. Even inside a flex-column inner row, align-self centers its label and shrinks its label line, so a block readout loses the full-width line it normally occupies.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.variants.css
- size: line
- cause: descendant selector leaks layout across row boundaries
- confidence: sure

## A read-only typed number applies a formatter reserved for slider readouts
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)
- scenario: A caller shares a format callback that draws a derived value across number fields, with control chosen by layout. The typed number ignores format as its documented slider-only contract specifies, but the same field renders the derived value when readOnly flips on. Its value appears to change merely because editing became unavailable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyReadout.tsx
- size: line
- cause: formatter applied without checking the control kind
- confidence: sure

## Unscaled tracks cannot keep a stop between native step positions
- where: packages/ui/src/components/Properties/sliderScale.ts:37 (trackPlace)
- scenario: Configure a linear 0–100 slider with step 10 and a stop at 55. The stop attraction can report and commit 55, with the mark and readout at 55, but the native range sanitizes its controlled value onto the step grid, so the thumb lands at 60. The scaled path already uses step="any" and preserves off-grid stops.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: native step sanitization after stop attraction
- confidence: sure

## A second pointer replaces stop tracking for the pointer actually dragging
- where: packages/ui/src/components/Properties/sliderStops.ts:76 (useTrackStops)
- scenario: Drag a range with stops using a touch pointer, put a second finger on the same track, then lift the second finger while still dragging the first. The second press cancels the first stop session and its release clears the held marker. Subsequent moves of the first drag use keyboard-style crossing instead of proximity snapping.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/sliderStops.ts
- size: function
- cause: subsequent presses replace the active stop session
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

<!-- done: 10 findings, files read: 39 -->
