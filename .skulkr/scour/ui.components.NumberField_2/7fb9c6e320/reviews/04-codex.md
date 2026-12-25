## Steppers miss native labels added after mount
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:20 (useNativeLabel)
- scenario: Mount a UnitField with steppers and an id, then reveal a separate label with matching htmlFor in a sibling component. The input gains its native name but the buttons keep their bare Increase and Decrease names. The same subscription also misses label associations changed through htmlFor or id.
- evidence: read
- severity: medium
- size: function
- cause: observer follows only labels associated at subscription time
- confidence: sure

## Native label text gives steppers a different name from the input
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:5 (labelText)
- scenario: Label a UnitField with `<label htmlFor="width"><img alt="Width" src="/width.svg" /></label>`. The input is named Width through the image alternative, but the steppers announce only Increase and Decrease because the walker sees no text nodes. Conversely, text in an aria-hidden decorative span is included in the button names.
- evidence: read
- severity: medium
- size: function
- cause: raw DOM text collection omits text alternatives and includes hidden content
- confidence: sure

## Removing a field during IME composition commits provisional text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:77 (leave)
- scenario: Start composing a numeric reading in a UnitField inside a menu and close the menu before compositionend. The unmount cleanup takes the numeric draft and sends onChange even though the IME has never finalized it. Blur before compositionend has the same problem, and the wheel and pointer steppers can also use the provisional text as their starting value.
- evidence: read
- severity: medium
- size: design
- cause: composition state gates the idle timer alone
- confidence: sure

## Suspense hiding a field settles its unfinished edit
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:36 (useUnitTyping)
- scenario: Type a readable draft with settleWhenIdle disabled, then let a Suspense boundary above the field show its fallback during an urgent update. React cleans up the hidden subtree's layout effects while preserving its state. That cleanup invokes onChange and discards the draft even though the field is still mounted and can be revealed again.
- evidence: read
- severity: medium
- size: design
- cause: layout effect cleanup is treated as proof of unmount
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

<!-- done: 4 findings, files read: 8 -->
