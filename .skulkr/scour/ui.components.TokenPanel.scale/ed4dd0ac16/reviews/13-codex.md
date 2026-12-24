## A scale preview callback is ignored unless a token preview callback is also supplied
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:47 (ScaleSlider)
- scenario: Render a generated factors scale with matching 4px and 8px steps and provide onScaleChange and onScaleInput to preview and commit rule edits. Leave onInput absent because the host only previews rule edits. Drag the 8px thumb outward. The slider commits a new rule on release but never calls onScaleInput during the drag. The two independently optional callbacks should work independently.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: The slider's edit hook installs the shared preview handler only when the token preview callback is present.
- confidence: sure

## The font-weight control cannot set an arbitrary variable-font weight
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:53 (TokenControl)
- scenario: A fontWeight token currently set to 400 drives a variable font. The author wants 450, a valid CSS weight. The select only offers multiples of 100 and adds a custom weight only when it already equals the token's value, so the author cannot set 450 or return to it after changing an existing 450 to 400.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: The select enumerates legacy weight increments and only preserves the current custom value.
- confidence: sure

## Dragging a factor can replace an override in another section
- where: packages/ui/src/components/TokenPanel/Scale.tsx:145 (Scale)
- scenario: Use the split-section setup from TokenPanel.test.tsx with 4px in Size and an overridden 20px in Other, generated from base 4 and factors [1, 3]. Drag the 4px thumb. Scale gives the slider only the Size tokens, so the edit treats the rule as matching every step and sends a new rule. A host that regenerates the rule's tokens, as the panel documents and Scale.test.tsx demonstrates, replaces the untouched 20px override with 12px. This should be a token-only edit, as it would be with both steps in one section.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/ScaleSlider.tsx, packages/ui/src/components/TokenPanel/useScaleEdits.ts
- size: function
- cause: Factor edit eligibility checks only the section's visible steps.
- confidence: sure

## Scale slider readouts ignore the number field's locale
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:73 (ScaleSlider)
- scenario: Under an I18nProvider with locale de-DE, a scale containing 1.5rem displays 1,5 in its step field but 1.5 in the readout immediately above it. The thumb's accessible value text also uses 1.5rem. The two controls for the same step should use the same decimal notation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: The custom readout and accessible value text stringify numbers directly.
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 4 findings, files read: 5 -->
