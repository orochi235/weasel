## The scale slider's custom thumbs override its dot shape
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:55 (ScaleSlider)
- scenario: Open an ordinary 4px, 8px, 16px scale. Each thumb supplies the BARE object, which wins over the slider-level `thumbShape="dot"` in SliderBody. SliderThumb paints a tab and SliderBody reserves no dot overhang. The scale's thumbs should use the specified dot shape while keeping their accessible names and empty faces.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Slider/SliderThumb.tsx, packages/ui/src/components/Slider/types.ts
- size: design
- cause: custom content and geometry share one mutually exclusive shape prop
- confidence: sure

## Scale-only preview callbacks are silently discarded
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:47 (ScaleSlider)
- scenario: Pass `scales`, `onScaleChange` and `onScaleInput` for an unmodified factors scale with values 10, 12 and 18, omitting the optional per-token `onInput`. Drag the middle thumb to 14. The rule commits on release but the host receives no rule preview during the drag, despite supplying its documented callback. useScaleEdits installs its preview dispatcher only when `a.onInput` exists.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: line
- cause: rule preview is gated on the token preview callback
- confidence: sure

## Drag rounding can move a thumb outside the advertised range
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:41 (ScaleSlider)
- scenario: Open a standalone 8px, 16px, 17px scale and press End on the last thumb. The slider's upper limit represents 25.5px, but the edit rounds to a whole 26px and commits that. The edit should select the largest writable value within the bound it presents.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: amount quantization runs after clamping against an unquantized range
- confidence: sure

## Grouping an unset numeric row can interrupt typing its value
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:33 (TokenControl)
- scenario: In a controlled TokenPanel with the default family size, put two plain dimensions and an unset dimension in one group. Focus the unset row and type the first digit of `12px`. Input publishes `1` immediately. itemsOf now counts three parseable dimensions and replaces the focused row with a Scale, so textFocused cannot protect the edit and typing loses focus. The text edit should remain in place until it finishes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/ui/src/components/TokenPanel/items.ts
- size: design
- cause: focused text editor lifetime is shorter than the grouping decision it triggers
- confidence: sure

## The scale reset restores earlier pins when it removes later ones
- where: packages/ui/src/components/TokenPanel/Scale.tsx:127 (Scale)
- scenario: In Theme Editor's Pins layer, pin three numeric steps of one scale and activate the group reset. Scale sends three synchronous callbacks. TokenLayer computes each removal from the same rendered draft and useLabHistory.update replaces the whole document with each result. Only the last pin stays removed. A group reset should remove all three pins in one operation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, apps/theme-editor/src/TokenLayer.tsx
- size: design
- cause: group reset fans out into edits computed against the same draft snapshot
- confidence: sure

## A controlled slider preview can change the drag's precision mid-gesture
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:40 (ScaleSlider)
- scenario: Render a controlled 8px, 16.5px, 32px scale whose documented onInput callback feeds the preview back into tokens. Drag the middle step to exactly 16px, then continue toward 16.4px before releasing. Once the preview reaches 16px, all incoming amounts are integers and places drops to zero, so 16.4px still writes 16px. With the same pointer path and local preview, the slider keeps its tenths and writes 16.4px. Both preview modes should retain the original drag precision.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: quantization is re-derived from live preview props
- confidence: sure

## A deliberate edit to the displayed rounded value cannot be saved
- where: packages/ui/src/components/TokenPanel/Scale.tsx:190 (ScaleStep)
- scenario: A scale contains a calculated 1.333333rem step, displayed as 1.3333. Select its text and explicitly enter 1.3333 to replace the calculated value with that exact amount. The component suppresses the reported change because the old and new amounts format alike. The same guard suppresses the edit in TokenControl and in the base and rule parameter fields. Preventing untouched blur from changing the token should still allow an explicit edit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/TokenControl.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: design
- cause: formatted equality substitutes for tracking whether the user edited the field
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 7 findings, files read: 5 -->
