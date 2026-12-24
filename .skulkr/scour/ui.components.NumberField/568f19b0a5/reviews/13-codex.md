## An unrelated pointer can end a held stepper
- where: packages/ui/src/components/NumberField/Steppers.tsx:81 (Stepper)
- scenario: Hold Increment with one finger, then tap Decrement with another and release that second finger. Both buttons share one stop callback and the release has no pointer ownership check, so the second finger can stop the first finger's repeat while it is still held.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: release handlers lack pointer identity
- confidence: sure

## A completed repeat can leave a window blur listener attached
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:33 (useStepRepeat)
- scenario: Hold Increment until it reaches max and the button becomes disabled. If the disabled button misses pointer-up, the timer stops itself on the spent check, but the window's blur listener remains until a later blur, another hold, or unmount.
- evidence: read
- severity: low
- fix: packages/ui-input/src/stepRepeat.ts
- size: function
- cause: internal repeat stop bypasses listener cleanup
- confidence: sure

## An idle commit can leave the draft showing a value the controller rejected
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:71 (useUnitTyping)
- scenario: A controlled field shows 10 and its onChange rejects 20 for an application rule. Type 20 and wait. The hook marks 20 as settled before calling the host and keeps showing 20 even after the host renders 10 again. A subsequent arrow steps from 20, although the controller still supplies 10.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: draft masking an authoritative value after settlement
- confidence: sure

## Wheel steps can reuse the same draft for multiple notches
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:83 (useUnitTyping)
- scenario: With 20 typed and still in the draft, two full upward wheel events arrive before React renders again. The first sends 21, and the second still reads the draft as 20, ignoring the carried 21. The second notch sends 21 again or is suppressed instead of reaching 22.
- evidence: read
- severity: medium
- size: function
- cause: render-captured draft takes priority over carried step
- confidence: sure

## A stepper can name a different field than the input it changes
- where: packages/ui/src/components/NumberField/UnitField.tsx:254 (UnitFieldBody)
- scenario: Give a field aria-labelledby pointing at a visible Width label and aria-label="Dimension" as a fallback. The input's accessible name is Width, but the buttons say Increase Dimension and Decrease Dimension.
- evidence: read
- severity: low
- size: line
- cause: stepper naming reverses accessible-name precedence
- confidence: sure

## An inherited invalid state suppresses the field's own error message
- where: packages/ui/src/components/NumberField/UnitField.tsx:134 (UnitField)
- scenario: Put a UnitField with errorMessage="Width is required" inside an invalid Field and omit UnitField's invalid prop. The input is announced invalid and its frame is styled invalid, but its error slot gets no ID and the message does not render.
- evidence: read
- severity: medium
- size: function
- cause: slot IDs use local invalidity while the control uses effective invalidity
- confidence: sure

## A fitted field can clip its steppers in a narrow layout
- where: packages/ui/src/components/NumberField/NumberField.module.css:112 (.fit .frame input)
- scenario: Put a fitted field with visible steppers in a 75px property cell and set --wzl-number-field-width to 12ch. The frame caps its width and hides overflow, but the input cannot shrink, so with steppers at the end the input can leave both buttons completely outside the visible frame. The input should yield room to the controls.
- evidence: read
- severity: medium
- size: line
- cause: inflexible input inside capped overflow-hidden frame
- confidence: sure

## Valid uppercase locale tags can produce English stepper names
- where: packages/ui/src/components/NumberField/stepperLabels.ts:51 (stepperLabelsFor)
- scenario: Set locale="FR-FR" on a UnitField. Intl accepts the case-insensitive tag and the field formats in French, but both the exact key and language fallback miss, so the steppers speak English. The equivalent fr-FR gets French labels.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive locale lookup
- confidence: sure

## Files read

packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 8 findings, files read: 11 -->
