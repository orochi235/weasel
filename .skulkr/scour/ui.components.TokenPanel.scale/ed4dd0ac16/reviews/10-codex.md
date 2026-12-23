## Scale thumbs use tab geometry even though the slider requests dots
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:55 (ScaleSlider)
- scenario: Open an ordinary 8px, 16px, 32px scale. Every thumb's custom shape overrides the slider's dot shape, so the thumbs use the default geometry that spans the track and the slider omits the clearance reserved for dots. Suppressing thumb text should preserve the requested dot geometry.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/types.ts, packages/ui/src/components/Slider/SliderThumb.tsx, packages/ui/src/components/Slider/SliderBody.tsx
- size: design
- cause: custom rendering and thumb geometry use the same option
- confidence: sure

## Rounding can send a scale thumb past its advertised track endpoint
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:46 (ScaleSlider)
- scenario: Drag the smallest thumb of an 8px, 16px, 32px scale all the way left. The fitted lower endpoint represents 5.333…px, but the whole-number writer commits 5px. With live token feedback, the held track then expands to fit 5px, moving the track under the pointer. Without feedback, the pending value sits outside the held track. Track endpoints should be reachable writable values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track limits ignore amount quantization
- confidence: sure

## A numeric token can stay in text mode after a focused editor is replaced
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:33 (TokenControl)
- scenario: Focus the text editor of a dimension token whose value is calc(1rem + 2px). Update the same token to fontWeight while it has focus, then update it back to a dimension with value 12px. The select replaces the text input and removing that focused node does not deliver its blur handler. The retained focus flag makes 12px reopen in text mode until the user focuses and blurs it again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus flag survives replacement of its input
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css
<!-- done: 3 findings, files read: 5 -->
