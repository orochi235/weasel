## NumberField held disabled for a reason draws its steppers dimmed twice
- where: packages/ui/src/components/NumberField/NumberField.module.css:74 (`.frame[data-disabled] .stepper:disabled`)
- scenario: `<NumberField disabled disabledReason="Locked by the template" />`. `racHold` turns a reachable disabled into React Aria's `isReadOnly` plus `data-held="disabled"` on the root. Field.module.css:103 then dims the frame to 0.5 through `.field[data-held='disabled'] .frame`. React Aria disables the stepper buttons on read-only, so `.stepper:disabled` sets them to opacity 0.4. The override that restores them to 1 under a dimmed frame needs `data-disabled` on the frame, and React Aria's `Group` sets that only for `isDisabled`, never for read-only. Result: the steppers sit at 0.2 while the input sits at 0.5. UnitField answers the same state differently: it puts `data-disabled` on its frame whenever `access.state === 'disabled'` (UnitField.tsx:203), so its steppers dim once. Expected: one dim at the frame, as with plain `disabled` and as in UnitField.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css, packages/ui/src/components/NumberField/NumberField.tsx
- size: line
- cause: the override is keyed on the frame's `data-disabled`, which a held-for-reason React Aria field never gets
- confidence: likely

## UnitField's onClear fires for a field that began empty, once a caller previews through onInput
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:103 (leave)
- scenario: A UnitField that is not mixed, has `value` NaN (empty), and takes `onInput`, `onClear` and `onChange`. Its parent stores each `onInput` value as `value`, the live-preview pattern the `onInput` doc describes. The person types `5`: `onInput(5)` fires and the parent sets `value` to 5. They delete back to empty and tab away. `leave` tests `!Number.isNaN(value)` against the current prop, which is now the preview 5, not the 5's starting point NaN, so it calls `onClear()`. The prop doc says onClear is "not called … for a field that showed no value to begin with". The check should use `began` (`typing.current?.from ?? value`), as the offset and commit branches next to it do.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: tests the live prop where it should test the value typing began from
- confidence: likely

## UnitField submits its value with a form while disabled
- where: packages/ui/src/components/NumberField/UnitField.tsx:153 (UnitField, hidden input)
- scenario: `<form><UnitField name="width" disabled value={20} onChange={…} /></form>`. The visible input gets the native `disabled` attribute, but the hidden `<input type="hidden" name="width">` that carries the value never gets `disabled`. So the form's `FormData` still contains `width=20`. A native disabled control, and React Aria's NumberField that this field mirrors, leaves its value out of the submission. Expected: no `width` entry while the field is disabled.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: line
- cause: hidden input ignores the hold state
- confidence: likely

## UnitField's `inputMode="decimal"` gives touch keyboards no minus sign, so a negative value or a `+=`/`-=` offset cannot be typed
- where: packages/ui/src/components/NumberField/UnitField.tsx:209 (UnitFieldBody input)
- scenario: On iOS Safari, `inputmode="decimal"` shows a keypad of digits and a decimal separator only. In a UnitField with `minValue={-100}`, or one documented to take `-=2mm` offsets and unit suffixes such as `mm` from `accepts`, a person on a phone cannot type `-5`, `+=5` or `12mm`. That leaves the field's own reason to exist, typed units, unreachable on that platform. Expected: an input mode that offers those characters, e.g. `text`, at least whenever `accepts`, an `onOffset` handler or a negative bound is present.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: line
- cause: input mode too narrow for the grammar the field reads
- confidence: likely

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 4 findings, files read: 10 -->
