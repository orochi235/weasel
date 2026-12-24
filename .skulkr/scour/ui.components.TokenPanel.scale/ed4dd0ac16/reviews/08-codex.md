## Scale refits treat amounts in different units as directly comparable
- where: packages/ui/src/components/TokenPanel/Scale.tsx:136 (Scale)
- scenario: A generated duration group with steps shown as 100ms and 0.2s switches from factors to step. The panel fits the raw numbers 100 and 0.2, producing a step of −99.8 even though the durations increase by 100ms. The rule switch needs comparable values in the generator's unit or needs to refuse the refit when it cannot establish them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/tokenTypes.ts
- size: design
- cause: refit drops units before comparing quantities
- confidence: sure

## The color picker is announced as editable in a read-only panel
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:95 (ColorInput)
- scenario: In a read-only panel, tab to the picker beside a hex color. It is a focusable native input with no held state exposed to assistive technology, but activating it does nothing. It should expose the hold like the native picker in ColorField.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native hold omits the changes flag
- confidence: sure

## Rounding a thumb's endpoint can commit a value outside the advertised range
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:46 (ScaleSlider)
- scenario: With steps of 1px, 2px and 3.3px, the slider chooses one decimal place and advertises an upper endpoint of 4.95px. End moves to that endpoint, which the edit rounds to 5px and commits. The displayed track limits and the values written at those limits should agree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds are calculated before amount quantization
- confidence: sure

## Scale readouts bypass the field locale
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:55 (ScaleSlider)
- scenario: In a German locale, a 1.25rem step is shown as 1,25 in its editable number field, while the slider prints 1.25 and supplies 1.25rem as its spoken value. The slider's visual and spoken amounts should use the same decimal convention as the adjacent field.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom readouts stringify raw numbers
- confidence: sure

## An overridden step can lose visible digits in the default scale grid
- where: packages/ui/src/components/TokenPanel/TokenPanel.module.css:236 (.steps)
- scenario: At a typical 16px root font size, a 300px-wide scale grid packs six columns of about 48px each. In a cell for an overridden 120px step, the 16px reset and 2px gap leave about 30px for the number field. Its two 8px padding edges and frame border leave about 12px for digits, so the value is clipped even before a mixed-unit suffix takes space. Each cell needs room for its displayed value and controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid minimum ignores field chrome and reset width
- confidence: likely

## Resetting a scale group can leave overrides in another section
- where: packages/ui/src/components/TokenPanel/Scale.tsx:127 (Scale)
- scenario: Supply one generated group and use the supported categorize callback to split its overridden steps across Size and Type. Both rows offer a reset named for the same group. Pressing either resets only its section's steps, leaving part of the named group overridden. The group reset should use the same group membership that the rule editor uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: group reset uses the local section's token subset
- confidence: sure

## Files read
packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css
<!-- done: 6 findings, files read: 5 -->
