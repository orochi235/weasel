## Unset enums display a selected fallback
- where: packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)
- scenario: Render an enum with unset=true, value="center", and "center" among its options. All four controls present Center as selected even though the base props explicitly say an unset field must show no chosen value. The dropdown and menu also bypass their unset placeholder.
- evidence: read
- severity: medium
- size: line
- cause: selection ignores unset
- confidence: sure

## Disabling a dialog row leaves its draft commit button active
- where: packages/ui/src/components/Properties/DialogRow.tsx:123 (DialogRow)
- scenario: Open the Cancelable story's dialog, edit its draft, then set the row disabled while the dialog is open. The body becomes held but Done still calls onDone and saves the draft. The row should prevent committing edits while disabled while allowing dismissal.
- evidence: read
- severity: medium
- size: function
- cause: only the dialog body observes the disabled state
- confidence: sure

## A horizontal flip alters the heights of off-grid curve points
- where: packages/ui/src/components/Properties/CurveField.tsx:94 (handleFlip)
- scenario: Supply defaults [0, 0.25, 1, 0.75], bounds 0..1, and step 0.1. Reset explicitly restores those exact heights. Flip horizontally then writes [0, 0.8, 1, 0.3] instead of [0, 0.75, 1, 0.25], so flipping back cannot restore the reset curve.
- evidence: read
- severity: medium
- size: function
- cause: horizontal transformation quantizes untouched coordinates
- confidence: sure

## The gallery overflows a viewport narrower than 320 CSS pixels
- where: packages/ui/src/components/Properties/Properties.gallery.stories.module.css:9 (.gallery)
- scenario: Open the All story in a 300 px preview pane. Even a single column requires 320 px, putting part of every panel beyond the pane. The single-column layout should fit the available width.
- evidence: read
- severity: low
- size: line
- cause: grid column minimum exceeds the available width
- confidence: sure

## Canceling a curve drag can overwrite the exact starting curve
- where: packages/ui/src/components/Properties/CurveField.tsx:90 (handleInput)
- scenario: Use a controlled live callback that writes the preview back and reset to [0, 0.25, 1, 0.75] with bounds 0..1 and step 0.1. Drag a point and press Escape. The editor sends the original points back through onInput, but CurveField snaps the restoration to [0, 0.3, 1, 0.8]. onCancel then runs with the caller's curve still altered.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/CurveEditor.tsx
- size: design
- cause: restoration values run through the preview quantizer
- confidence: sure

## Curve buttons commit edits that change nothing
- where: packages/ui/src/components/Properties/CurveField.tsx:94 (handleFlip, handleFlipVertical, handleReset)
- scenario: With bounds 0..1 and the current curve and defaults both [0, 0.5, 1, 0.5], click Reset or either Flip. Each calls onChange with an identical curve, creating a no-op history entry for a consumer that records every commit. The edit protocol reserves onChange for edits that changed the value.
- evidence: read
- severity: low
- size: function
- cause: button handlers send changes without comparing results
- confidence: sure

## Slider readout text can exceed the width reserved for the displayed value
- where: packages/ui/src/components/Properties/NumberControls.tsx:321 (EditableReadout)
- scenario: Use an open slider with min=200 and value=500000, or type 500000 into its readout. The track spans 200..300, so the fit calculation considers only three-digit entries and the input remains sized near its default 4.5ch. The displayed value is clipped even though open sliders explicitly support values past the track.
- evidence: read
- severity: medium
- size: line
- cause: fit samples only the track
- confidence: sure

## An endless readout can announce a current value above its accessible maximum
- where: packages/ui/src/components/Properties/NumberControls.tsx:330 (EditableReadout)
- scenario: Use a slider over 0..100 with valueRange set to { min: 20, max: 80 }, endless="max", and a current value of Infinity after selecting the endless stop. The spinbutton exposes aria-valuenow=101 against aria-valuemax=80. Its current-value position uses the synthetic stop while its bounds use the finite value range, giving assistive technology contradictory range metadata.
- evidence: read
- severity: low
- size: function
- cause: current and bound attributes use different domains
- confidence: sure

## Opacity-only drags send RGB previews to callers without a live alpha callback
- where: packages/ui/src/components/Properties/ColorControls.tsx:52 (ColorControl)
- scenario: Pass value="#ff0000", alpha=0.5, onInput for RGB, and onAlphaChange for commit-only opacity editing. Drag opacity to 60%. RGB has not moved, but every preview writes "#ff0000" to onInput because the live alpha callback is absent. On release only onAlphaChange fires, so an RGB edit transaction opened by those previews has no matching RGB commit.
- evidence: read
- severity: medium
- size: line
- cause: missing alpha callback forces an unrelated RGB report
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

<!-- done: 9 findings, files read: 13 -->
