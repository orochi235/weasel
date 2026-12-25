## An unset enum displays its fallback as selected
- where: packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)
- scenario: Render a property with value="fill", unset, options including "fill", and onClear. The select and menu display Fill, the radio selects Fill, and the segmented bar lights Fill. An unset field should show no selected option, or select Unset in the clearable radio.
- evidence: read
- severity: medium
- size: line
- cause: selected-option lookup ignores unset
- confidence: sure

## An opacity preview calls the RGB callback when alpha has no preview callback
- where: packages/ui/src/components/Properties/ColorControls.tsx:53 (ColorControl)
- scenario: Hold a red color and numeric alpha in separate state, supply onInput for RGB previews and onAlphaChange for commit-only opacity, and drag the opacity slider. Every opacity preview calls the RGB preview callback with red, even though the RGB never moved. Consumers using RGB previews to open an edit receive an RGB preview with no matching RGB commit, since the settle path has onAlphaChange and routes only to it.
- evidence: read
- severity: medium
- size: line
- cause: missing channel callback falls back to the RGB callback
- confidence: sure

## A native dialog editor stays editable after the row is disabled
- where: packages/ui/src/components/Properties/DialogRow.tsx:135 (DialogRow)
- scenario: Open the Live story's dialog, then set disabled on the row while it is open. The textarea still accepts typing and persists it immediately through setText. Disabled supplies context to kit controls, which the story's native textarea never reads.
- evidence: read
- severity: medium
- size: function
- cause: context-only hold on arbitrary dialog content
- confidence: sure

## Escape rounds an off-grid curve instead of restoring it
- where: packages/ui/src/components/Properties/CurveField.tsx:90 (CurveField)
- scenario: Reset to a declared default with a stop at y=0.37 and step=0.1 on a 0–1 range. Drag that stop and have onInput write previews to state. Escape makes CurveEditor send the starting point as a putback, but handleInput snaps it to 0.4 before onCancel, so the preview consumer retains a changed curve.
- evidence: read
- severity: medium
- size: function
- cause: rollback and preview share unconditional quantization
- confidence: sure

## Curve drags within a single step can commit an unchanged value
- where: packages/ui/src/components/Properties/CurveField.tsx:91 (CurveField)
- scenario: Drag only the vertical position of a pinned endpoint from 0.5 to about 0.52 with step=0.1 and release. CurveEditor sees changed raw points, while CurveField sends the original flat array contents to onInput and onChange. The edit protocol calls for cancellation after preview when the reported value returns to its starting value.
- evidence: read
- severity: medium
- size: function
- cause: edit completion compares raw points before quantization
- confidence: sure

## Disabling a popover paint field drops its pending edit callbacks
- where: packages/ui/src/components/Properties/ColorControls.tsx:86 (PaintControl)
- scenario: Drag an opacity slider inside a paint popover with onInput writing previews and onCancel ending the transaction. Disable the property while the pointer is held. The render that closes PaintField's popover also strips onInput and onCancel, so the closing editor can lose the callbacks needed to restore the original paint and close the transaction.
- evidence: read
- severity: medium
- size: line
- cause: disabled rendering omits the active editor's callbacks
- confidence: likely

## A legal finite value near an endless track end becomes infinity when typed
- where: packages/ui/src/components/Properties/NumberControls.tsx:139 (sliderBounds)
- scenario: Use a slider with min=0, max=100, step=1, endless="max", and valueRange.max=200. Type 101 into its readout. The finite input maps to the track's infinity stop and commits Infinity, while typing 102 commits 102. A typed finite 101 is within the declared value range.
- evidence: read
- severity: medium
- size: function
- cause: numeric readout and pointer positions share infinity decoding
- confidence: sure

## Preference sliders silently drop their relative-edit callback
- where: packages/ui/src/components/Properties/NumberControls.tsx:238 (SliderReadout)
- scenario: The Prefs number adapter passes onOffset when its state supplies update, including when the leaf selects slider. In a determinate slider readout type +=5. The readout tries to read it as an absolute value and cancels without calling update, while the typed number control forwards the same callback and applies the relative edit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/fieldTypes.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: design
- cause: relative edits accepted on the shared number prop type but implemented only for inputs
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
<!-- done: 8 findings, files read: 13 -->
