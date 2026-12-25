## Row help can describe a disabled control instead of the enabled control reached by Tab
- where: packages/ui/src/components/Properties/rowHelp.ts:72 (useRowHelp)
- scenario: A group row contains a disabled native button followed by an enabled input. The button still reports a nonnegative tabIndex and takes the help ID. Tab skips it and the input has no description, even though focusing the input opens the tooltip.
- evidence: read
- severity: medium
- size: function
- cause: tabIndex used without checking whether the element can receive focus
- confidence: sure

## Row help stays open when focus moves into a nested row
- where: packages/ui/src/components/Properties/rowHelp.ts:100 (useRowHelp)
- scenario: Tab onto an outer object row's control, wait for help, then Tab into a nested row's field. The outer focusout sees that the new target is anywhere inside its DOM subtree and leaves its tooltip open, while the nested row can open a second tooltip.
- evidence: read
- severity: medium
- size: line
- cause: blur uses containment instead of row ownership
- confidence: sure

## The validation story leaves its native inputs without error semantics
- where: packages/ui/src/components/Properties/PropertyRow.stories.tsx:49 (WithError)
- scenario: Tab into either Name input in WithError. The alert renders, but the native input never consumes the row's field context, so it has neither aria-invalid nor a reference to the error.
- evidence: read
- severity: low
- size: line
- cause: native inputs bypass field semantics
- confidence: sure

## JSX units lose the suffix styling passed by readouts
- where: packages/ui/src/components/Properties/unitSuffix.tsx:26 (UnitSuffix)
- scenario: Pass a JSX word or compound unit to an inline numeric slider. String units get the readoutUnit class and hang below the digits. The JSX branch drops that class and stays in flow, widening the readout and taking room from the track.
- evidence: read
- severity: medium
- size: function
- cause: className is applied only to string units
- confidence: sure

## Linear slider thumbs cannot display stops between native steps
- where: packages/ui/src/components/Properties/sliderScale.ts:37 (trackPlace)
- scenario: Set min=0, max=100, step=10 and stops=[55]. A keyboard step crossing 55 or a drag snapping to its mark can report 55, but writing 55 back to the native range with step=10 sanitizes the thumb value to 60. The readout and marker report 55 while the thumb sits elsewhere.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx, packages/ui/src/components/Properties/sliderStops.ts
- size: design
- cause: native step grid cannot represent all configured snap points
- confidence: sure

## Bare validation replaces an enclosing field's name and description
- where: packages/ui/src/components/Properties/rowError.tsx:31 (BareRow)
- scenario: Put a bare validated control inside a Field with its own label and help. While valid it takes the outer field's naming and description attributes. When the local error appears, BareRow replaces that context with just the error attributes, dropping the name, id and help the control took from the field.
- evidence: read
- severity: medium
- size: function
- cause: validation replaces field semantics instead of extending them
- confidence: sure

## Adding an accessible name disconnects a custom row's explicit label target
- where: packages/ui/src/components/Properties/PropertyRow.tsx:172 (PropertyRow)
- scenario: Render a custom PropertyRow with htmlFor="width" and a kit Input inside, then give the Input an aria-label. The input previously took width from the row's scope. It now takes no scoped id because it names itself, while the row still points at width. Clicking the visible label no longer focuses the input.
- evidence: read
- severity: medium
- size: function
- cause: fixed label target with no control claim or independent id propagation
- confidence: sure

## Escape delays the rollback of debounced string previews without an onCancel callback
- where: packages/ui/src/components/Properties/fieldControls.tsx:146 (StringControl)
- scenario: Use a live string field with onInput and inputWaitMs but no onCancel. Let a draft reach the preview, then press Escape. useTextDraft queues restoration through the debounced input handler. The cancel flush is absent and rollback waits for the debounce, even though the visible field has already left the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/useDebouncedText.ts
- size: function
- cause: cancellation flush depends on an optional callback
- confidence: sure

## Read-only numeric input applies a formatter that editing ignores
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)
- scenario: A typed number field carries both a display and a format from shared props. The editable field renders using display. Turning on readOnly invokes format, even though format is documented as a slider readout option and readOnly promises the editable control's words.
- evidence: read
- severity: low
- size: line
- cause: slider formatter ignores control variant in read-only rendering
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

<!-- done: 9 findings, files read: 39 -->
