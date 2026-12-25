## NumberField submits a disabled value when it has a disabled reason
- where: packages/ui/src/components/NumberField/NumberField.tsx:120 (NumberField)
- scenario: In a form, render a named NumberField with defaultValue={120} and disabled. FormData omits the value. Add disabledReason="Locked" and FormData now includes 120, even though the field remains disabled. UnitField excludes the value in both cases.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: submission follows React Aria's focusability workaround instead of the field's access state
- confidence: sure

## The decimal keypad prevents typing offsets that UnitField supports
- where: packages/ui/src/components/NumberField/UnitField.tsx:280 (keypadReads)
- scenario: On a phone with a digits-and-separator decimal keypad, focus a default-display UnitField at 10 with minValue={0} and no onOffset. The documented `+=5` and `-=2` syntax works with a hardware keyboard, but the requested touch keypad has no equals key, so the user cannot type those offsets. The fallback that applies the offset to value also needs access to those keys.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keypad choice treats a missing onOffset callback as disabled offset syntax
- confidence: sure

## A mixed UnitField is announced as required even when it may be left empty
- where: packages/ui/src/components/NumberField/UnitField.tsx:241 (UnitFieldBody)
- scenario: Open an inspector for several items with different values in a UnitField configured with required and mixed. The input shows Mixed and deliberately permits form submission untouched, but aria-required stays true, telling a screen-reader user they need to supply a value. When mixed clears, both native and announced required state should apply again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: native and accessible required attributes use different predicates
- confidence: sure

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
<!-- done: 3 findings, files read: 7 -->
