## Steppers miss labels added or retargeted after mount
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:20 (useNativeLabel)
- scenario: Render a steppable UnitField with an explicit input id, then reveal its matching external label on a state change. The observer remains attached to the original label list, which was empty, so the buttons can retain bare Increase and Decrease even after the input has a native label. An existing label whose htmlFor changes has the same subscription problem because attributes are excluded.
- evidence: read
- severity: medium
- size: function
- cause: snapshot of label associations taken only at subscription
- confidence: sure

## Stepper names omit image labels and include hidden label text
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:8 (labelText)
- scenario: Name a steppable UnitField with an external native label containing an image with alt="Width". The input gets Width from the label, but the buttons get bare Increase and Decrease because the image supplies no text node. Conversely, a span with hidden tooltip text inside the label is copied into the buttons' names even though the input's accessible name excludes it.
- evidence: read
- severity: medium
- size: design
- cause: raw text traversal in place of accessible naming
- confidence: sure

## Japanese steppers break a possessive particle away from the field name
- where: packages/ui/src/components/NumberField/stepperLabels.ts:54 (stepperName)
- scenario: In ja-JP a UnitField named by a label element reading 幅 gives the stepper a separately referenced label reading を拡大. ARIA concatenates the two references with a space, producing 幅 を拡大, while the same field named through aria-label produces 幅を拡大. Both naming paths should preserve the locale's particle attachment.
- evidence: read
- severity: low
- size: design
- cause: self-reference concatenation inserts a word boundary
- confidence: sure

## Arrow stepping ignores an infinity draft that blur reads as a finite bound
- where: packages/ui/src/components/NumberField/typedNumber.ts:24 (stepFor)
- scenario: In a UnitField at 5 with maxValue 10 and no endless end, type ∞ and press ArrowDown. Stepping rejects the raw infinity and commits 4 from the old value. The typing preview and blur both accept the same text as 10, so stepping inward should start at the bounded end and reach 9.
- evidence: read
- severity: low
- size: function
- cause: raw infinity tested before checking whether a finite bound can hold it
- confidence: sure

## An offset can silently bypass the caller's offset handler
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:87 (leave)
- scenario: In a field at 5 with maxValue 10 and an onOffset handler, type +=∞ and blur. The offset reader accepts infinity, but the finite check sends it down the absolute-value path, where it clamps to 10 and calls onChange. The offset callback is documented as replacing absolute commits for offset text. If the delta is unsupported, the field should reject it instead of changing the absolute value.
- evidence: read
- severity: low
- size: function
- cause: unsupported callback delta falls through to absolute commit
- confidence: sure

## An active composition can commit through a wheel step
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:55 (step)
- scenario: Focus a UnitField and use an input method that leaves a parseable numeric candidate in the text during composition. Scroll one notch over the field before confirming that candidate. The wheel path reads and steps the provisional number, takes the draft, and commits through onChange even if the user later cancels the composition. The composition guards only cover key events and idle timing.
- evidence: read
- severity: medium
- size: function
- cause: stepping ignores composition state
- confidence: sure

## Removing a field mid-composition commits unfinished text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:97 (settle)
- scenario: While composing a parseable number in a UnitField inside a dismissible panel, close the panel without delivering compositionend. The unmount cleanup settles the unfinished draft as an ordinary value, so the application keeps a candidate the user never confirmed. An unfinished composition should be discarded during removal.
- evidence: read
- severity: medium
- size: function
- cause: unmount settlement treats composing text as final
- confidence: sure

## Files read

packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/typedNumber.ts
packages/ui/src/components/NumberField/useNativeLabel.ts
packages/ui/src/components/NumberField/useRequiredValue.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useTypedDraft.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 7 findings, files read: 8 -->
