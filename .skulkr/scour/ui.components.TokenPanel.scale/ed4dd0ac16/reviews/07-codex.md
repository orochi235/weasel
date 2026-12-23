## A scale thumb can report a value outside its accessible range during a drag
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:46 (ScaleSlider)
- scenario: Drag the lowest step of an 8px, 16px, 31.5px scale to the left edge without a host preview callback. The held lower bound is about 5.333px, but the one-decimal writer rounds that to 5.3px. Slider clamps the thumb's painted position to the rail and exposes log2(5.3) as aria-valuenow, below aria-valuemin. The editable value should stay within the announced range.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: unrounded endpoints bound rounded previews
- confidence: sure

## Equal steps make all but the topmost thumb unavailable to the pointer
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:51 (ScaleSlider)
- scenario: Set a generated scale's step rule to zero with an 8px base. All positive steps draw at log2(8), with identical thumb boxes. Clicking the pile always targets the topmost thumb instead of letting a pointer user choose which token to adjust. The separated readouts identify the tokens but do not select their thumbs. The step fields and keyboard still allow individual edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: coincident thumb hit targets
- confidence: sure

## Files read
packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css
<!-- done: 2 findings, files read: 5 -->
