## A NumberField disabled with a reason still submits its value
- where: packages/ui/src/components/NumberField/NumberField.tsx:120 (NumberField)
- scenario: Put a named NumberField in a form with `disabled` and `disabledReason="Locked"`. FormData includes the locked value. The same field without a reason and a UnitField disabled with a reason both omit the value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/NumberField.tsx
- size: line
- cause: submission uses React Aria's focusability adapter as the disabled state
- confidence: sure

## Touch and pen stepper holds can keep repeating after the pointer moves outside
- where: packages/ui/src/components/NumberField/Steppers.tsx:66 (Stepper)
- scenario: Press the increment button with a pen or finger on a direct-manipulation browser, slide outside the button without triggering a browser pan, and keep contact. Implicit pointer capture suppresses the leave event, so the button keeps stepping until release. Moving a mouse outside ends the same hold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx, packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: hold exit depends on pointerleave during implicit pointer capture
- confidence: likely

## The touch keypad blocks documented offsets without an onOffset callback
- where: packages/ui/src/components/NumberField/UnitField.tsx:279 (keypadReads)
- scenario: Use a nonnegative UnitField with the default display, minValue={0}, and no onOffset. With a hardware keyboard, typing `+=5` adds five and commits through onChange as documented. On a phone with a digits-and-decimal keypad, the field selects that keypad and the user cannot type the offset operators.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: keypad selection checks for an offset callback instead of whether offset syntax is accepted
- confidence: sure

## Focused UnitFields swallow diagonal horizontal scrolling
- where: packages/ui/src/components/NumberField/UnitField.tsx:307 (useWheelSteps)
- scenario: Focus a UnitField inside a horizontally scrollable panel and swipe mostly sideways on a trackpad. Any incidental vertical delta causes the listener to cancel the whole scroll event while the field can step. This blocks horizontal scrolling even before the vertical delta reaches a step and can eventually change the number.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: wheel handling claims events without checking their dominant axis
- confidence: sure

## Partial wheel travel carries over to unrelated gestures
- where: packages/ui/src/components/NumberField/UnitField.tsx:309 (useWheelSteps)
- scenario: While a UnitField stays focused, move a trackpad 40 pixels vertically and stop. Minutes later move eight pixels in the same direction. The second gesture changes the value immediately because it inherits the first gesture's travel, even though neither gesture reached the 48-pixel step threshold by itself.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: accumulated wheel travel has no idle expiry
- confidence: sure

## Submitting synchronously from UnitField onBlur sends the previous value
- where: packages/ui/src/components/NumberField/UnitField.tsx:256 (UnitFieldBody)
- scenario: A form keeps a named UnitField's value in React state and calls requestSubmit from onBlur. With idle settling disabled, change 20 to 25 and tab out. typing.blur calls onChange(25) and queues the parent update, then onBlur submits before React updates the hidden input. FormData still reads 20.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: the blur callback runs before the submitted value reflects the commit
- confidence: sure

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx

<!-- done: 6 findings, files read: 7 -->
