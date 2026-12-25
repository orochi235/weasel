## Steppers miss native labels added after the field mounts
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:21 (useNativeLabel)
- scenario: Mount a UnitField with an id and steppers, then have a sibling independently render a matching label through its htmlFor. The input acquires its native label, but the steppers still announce only their actions. Replacing an existing label node also leaves the observer attached to the old node.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useNativeLabel.ts
- size: function
- cause: subscription watches only the initial label nodes
- confidence: sure

## Native labels with adjacent block children lose word boundaries in stepper names
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:9 (labelText)
- scenario: An external native label contains two adjacent block-styled spans with the text “Stroke” and “width”. The steppers announce “Increase Strokewidth” because the walker concatenates those text nodes without the boundaries present in the label’s rendered accessible name.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useNativeLabel.ts
- size: function
- cause: raw text-node concatenation
- confidence: sure

## Native image labels lose their alternative text in stepper names
- where: packages/ui/src/components/NumberField/useNativeLabel.ts:8 (labelText)
- scenario: Give a UnitField with steppers the external label `<label htmlFor="width"><img src="width.svg" alt="Width" /></label>`. The input is named Width, while the steppers only announce Increase and Decrease because the tree walker never visits the image alternative.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useNativeLabel.ts, packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: extracts text nodes in place of native label naming
- confidence: sure

## Cyrillic Serbian fields announce Latin-script stepper labels
- where: packages/ui/src/components/NumberField/stepperLabels.ts:41 (LABELS)
- scenario: Use the ordinary Serbian locale `sr-RS`, whose likely script is Cyrillic, with a field named “Ширина”. Stepper lookup has only the Latin text under `sr-SP`, so it produces a mixed-script name such as “Povećaj Ширина”.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/stepperLabels.ts
- size: line
- cause: one Latin entry for a language with two commonly used scripts
- confidence: sure

## Infinite offsets bypass the supplied offset callback and can write an absolute value
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:87 (useUnitTyping leave)
- scenario: In a field at 10 with a maximum of 100 and an onOffset callback, enter `+=∞` and blur. The documented number parser reads infinity, but the offset branch skips it and the absolute branch commits 100 through onChange. The field should consistently reject the non-finite delta or handle it through the offset path.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: rejected callback deltas fall through to absolute arithmetic
- confidence: sure

## A wheel step can commit an unfinished IME draft
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:60 (useUnitTyping spin)
- scenario: While a numeric composition displays a readable intermediate value such as `15`, roll the wheel over the focused field. With room to step, spin consumes the draft and commits 16 before composition ends. Keyboard handling and idle settling already defer to composition, and wheel and pointer stepping should preserve the unfinished draft as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: non-keyboard stepping bypasses the composition guard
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

<!-- done: 6 findings, files read: 8 -->
