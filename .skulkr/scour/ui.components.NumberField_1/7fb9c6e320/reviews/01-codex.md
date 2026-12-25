## Focused UnitField can submit the previous value while showing a new one
- where: packages/ui/src/components/NumberField/UnitField.tsx:161 (UnitField)
- scenario: In a form with a named field holding 20, type 30 and immediately submit with a keyboard shortcut that calls requestSubmit while the field retains focus. Before idle settle, the visible input shows 30, native required validation passes, and the hidden input submits 20. The form should settle the draft before submitting its numeric value.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: form serialization and validation bypass draft settlement
- confidence: sure

## Decimal keypad hides the characters needed for built-in offsets
- where: packages/ui/src/components/NumberField/UnitField.tsx:279 (keypadReads)
- scenario: On a touch device, a plain field with minValue=0 and value=10 selects a decimal keypad when onOffset is omitted. That keypad cannot enter the documented +=5 edit, even though omitting onOffset expressly enables applying the offset through onChange.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: offset syntax mistaken for an opt-in callback feature
- confidence: sure

## Focused UnitField consumes diagonal scrolling intended to move sideways
- where: packages/ui/src/components/NumberField/UnitField.tsx:307 (useWheelSteps)
- scenario: Swipe horizontally across a scrollable toolbar while its UnitField is focused and can step. A trackpad delta with a large X component and a small nonzero Y component has its entire default action canceled, and repeated events may change the number. A horizontal-dominant swipe should scroll the toolbar.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: any nonzero vertical delta claims the whole wheel event
- confidence: sure

## Adding a disabled reason makes NumberField submit a disabled value
- where: packages/ui/src/components/NumberField/NumberField.tsx:120 (NumberField)
- scenario: A named NumberField with defaultValue=3 and disabled is omitted from FormData. Add disabledReason so the user can discover why it is disabled, and FormData now includes 3. The reason changes focusability and explanation, while submission should still omit the disabled field as UnitField does.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: hidden input uses React Aria's focusability mapping instead of control access
- confidence: sure

## Required NumberField treats a mixed selection as missing
- where: packages/ui/src/components/NumberField/NumberField.tsx:101 (NumberField)
- scenario: In a validating form, set required and mixed for a field representing a selection whose members already have different widths. The wrapper sends NaN to React Aria while retaining required validation, so the mixed selection fails validation until the user replaces the existing values. UnitField allows that same mixed state through required validation.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: mixed display sentinel is also used as the required-validation value
- confidence: sure

## Files read

packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx

<!-- done: 5 findings, files read: 7 -->
