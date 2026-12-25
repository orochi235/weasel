## A finite slider readout entry can turn into infinity
- where: packages/ui/src/components/Properties/NumberControls.tsx:139 (sliderBounds)
- scenario: With endless="max", max=10, step=1 and valueRange={min:0}, start at 12 and press ArrowDown in the readout. It reports Infinity instead of 11. Typing 11 does the same, while typing 12 stays finite. The documented valueRange permits both finite entries.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: finite typed and stepped values share the track's reserved infinity position
- confidence: sure

## A slider can announce a different numerical value from its readout
- where: packages/ui/src/components/Properties/NumberControls.tsx:330 (EditableReadout)
- scenario: For an endless slider with max=5000 and step=100, a value of Infinity is shown as “never” but aria-valuenow reports 5100, the internal track position. The spinbutton exposes that synthetic value as a finite numerical state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: track coordinates used as the spinbutton's semantic value
- confidence: sure

## An unset enum can still show the fallback as selected
- where: packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)
- scenario: An optional enum is unset and receives its inherited fallback "left" in value, with Left among its options. Radio, toggle, select, and menu still present Left as chosen. Number and font controls suppress the fallback in the same unset state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selection checks mixed but ignores unset
- confidence: sure

## The dialog's native editor remains editable when the row becomes disabled
- where: packages/ui/src/components/Properties/DialogRow.tsx:135 (DialogRow)
- scenario: Open the Live story's dialog, then set the row's disabled prop. Its textarea still takes keystrokes and updates the summary through setText. The Disabled scope only affects kit controls that consume it, leaving the story's native textarea active despite the row's documented disabled behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context-only hold on arbitrary dialog children
- confidence: sure

## Disabling an open paint swatch drops its cancellation callback
- where: packages/ui/src/components/Properties/ColorControls.tsx:85 (PaintControl)
- scenario: Start a live preview in a paint swatch and disable its row before the edit settles. PaintField forces the popover closed as it becomes held, but the disabled branch has already removed onCancel and onInput. An owner relying on the edit protocol cannot receive cancellation through those disabled props.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled branch drops the in-flight edit callbacks
- confidence: likely

## A dialog trigger with a JSX label is named only by its current value
- where: packages/ui/src/components/Properties/DialogRow.tsx:74 (DialogRow)
- scenario: Render label={<strong>Globs</strong>} and summary="a, b". The trigger's name becomes "a, b", with nothing identifying the property it opens. A string label names the same trigger "Edit Globs" and exposes the current value as a description.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trigger naming skips ReactNode labels
- confidence: sure

## A labeled curve row can leave its keyboard-focusable plot unnamed
- where: packages/ui/src/components/Properties/CurveField.tsx:113 (CurveField)
- scenario: Render CurveField without aria-label in a PropertyRow whose label is <strong>Contour</strong>. The outer group receives the row's aria-labelledby, but the focusable inner Plot2D gets undefined through useNameText, which extracts only strings. The group and its keyboard entry point expose different names.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/CurveEditor.tsx, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: function
- cause: plot naming forwards only a string label
- confidence: sure

## The Properties gallery forces horizontal overflow on narrow viewports
- where: packages/ui/src/components/Properties/Properties.gallery.stories.module.css:9 (.gallery)
- scenario: Open All in a story viewport whose content is 300 CSS pixels wide. A grid track must be at least 320 pixels, so the panels cannot fit even as a single column.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed minimum grid track width
- confidence: sure

## The dialog trigger stays focusable without exposing its disabled reason
- where: packages/ui/src/components/Properties/DialogRow.tsx:95 (DialogRow)
- scenario: Render the Globs row disabled with disabledReason="Preset is locked". Its trigger stays in the tab order because it has a reason. On focus its only description is the summary ("a, b"). The reason shown by the row is never attached to the trigger or offered by a trigger tooltip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native trigger bypasses the kit's hold semantics
- confidence: sure

## Previewing separate opacity can invoke the RGB input callback
- where: packages/ui/src/components/Properties/ColorControls.tsx:53 (ColorControl)
- scenario: A consumer previews color via onInput and persists opacity via onAlphaChange, with no onAlphaInput, as allowed by the separate callback API. Dragging opacity on a red swatch calls the RGB onInput with the same red on each move, even though the settled callback only reports opacity. A consumer can start an RGB preview transaction that receives no RGB commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing alpha callback is treated as a reason to emit RGB
- confidence: sure

## End can change the same slider differently depending on its keyboard entry point
- where: packages/ui/src/components/Properties/NumberControls.tsx:372 (EditableReadout)
- scenario: A slider with a 0–100 track and valueRange={min:0,max:200} uses its normal readout to accept keyboard edits. End there commits 200. Give the same slider a custom readout, so SliderTrack becomes the keyboard entry point, and End commits 100. For an open valueRange with no max, End does nothing in the editable readout but commits 100 on the track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readout and track resolve Home and End against different bounds
- confidence: sure

## Files read

packages/ui/src/components/Properties/ColorControls.tsx
packages/ui/src/components/Properties/CurveField.module.css
packages/ui/src/components/Properties/CurveField.stories.tsx
packages/ui/src/components/Properties/CurveField.tsx
packages/ui/src/components/Properties/CurveMarks.tsx
packages/ui/src/components/Properties/DialogRow.stories.tsx
packages/ui/src/components/Properties/DialogRow.tsx
packages/ui/src/components/Properties/EnumControl.tsx
packages/ui/src/components/Properties/FontControls.tsx
packages/ui/src/components/Properties/NumberControls.tsx
packages/ui/src/components/Properties/Properties.gallery.stories.module.css
packages/ui/src/components/Properties/Properties.gallery.stories.tsx
packages/ui/src/components/Properties/Properties.metrics.stories.module.css

<!-- done: 11 findings, files read: 13 -->
