# Findings: ui.components.NumberField

## A NumberField held disabled for a reason dims its steppers twice
- where: packages/ui/src/components/NumberField/NumberField.module.css:73 (`.frame[data-disabled] .stepper:disabled`)
- scenario: `<NumberField disabled disabledReason="…">` (or inside a disabled scope with a reason). `racHold` makes it React Aria read-only with `data-held='disabled'` on the root, so `Field.module.css:103` (`.field[data-held='disabled'] .frame`) dims the frame to 0.5. React Aria disables the stepper buttons when read-only, so `.stepper:disabled` sets 0.4 on them as well. The override that undoes the stepper dim only matches `.frame[data-disabled]`, and the Group gets `data-disabled` only for `isDisabled`, never for a hold. The steppers render at 0.2 opacity (and the disabled filter applies twice), where a plain disabled field shows them at the frame's 0.5. UnitField doesn't have this problem because it puts `data-disabled` on its frame for any disabled access.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: override keyed on `data-disabled` only, not on the held state
- confidence: likely

## UnitField's arrow, Home and End keys step whatever modifier is held, so Shift+Arrow steps 1 and Shift+Home cannot select text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:122 (fieldKey)
- scenario: in a focused UnitField, Shift+ArrowUp steps by one step and calls `preventDefault`, where the kit's own convention (`COARSE_STEPS` in `packages/quantity/src/spin.ts`: "an arrow with Shift held, or Page Up and Page Down") makes it a coarse step of ten. On a bounded field, Shift+Home and Shift+End jump to a bound instead of selecting the text. Cmd/Ctrl/Alt+Arrow, which move the caret on macOS, step the value too. `fieldKey` passes only `e.key` to `spin`, so it never sees modifiers.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: modifiers ignored when routing keys to spinKey
- confidence: sure

## Stepper buttons override React Aria's localized labels with a hard-coded English "Increment"/"Decrement"
- where: packages/ui/src/components/NumberField/NumberField.tsx:102 (NumberField), packages/ui/src/components/NumberField/Steppers.tsx:26 (Steppers)
- scenario: a NumberField rendered under `<I18nProvider locale="de-DE">`. React Aria's increment and decrement buttons would announce a localized "Increase/Decrease {field label}". The explicit `aria-label="Increment"` replaces that, so a screen reader hears English with no field name in every locale. UnitField's steppers (Steppers.tsx) use the same fixed English strings, even though the field takes a `locale` prop.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/NumberField/Steppers.tsx
- size: line
- cause: fixed English aria-labels
- confidence: likely

## A UnitField's form value submits as "Infinity" for an endless value
- where: packages/ui/src/components/NumberField/UnitField.tsx:159 (UnitField, hidden input)
- scenario: `<UnitField name="w" endless=… />` holding `Infinity` (typed, or stepped past the bound) submits `w=Infinity` via `String(shown)`. The prop's docs promise "a plain number in the unit the field shows". The output is not a number that a typical server-side number parser accepts, and nothing documents it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: line
- cause: String() of a non-finite value
- confidence: sure

## The wheel steps once per wheel event, so a trackpad swipe on a focused UnitField jumps by dozens of steps
- where: packages/ui/src/components/NumberField/UnitField.tsx:252 (useWheelSteps)
- scenario: with a UnitField focused, a macOS trackpad two-finger swipe (and its momentum tail) delivers tens of `wheel` events with small `deltaY`. Each one with `deltaY !== 0` calls `spin`, so one light swipe moves the value by 20–50 steps. The prop doc's "a wheel notch" unit only holds for a notched mouse wheel. Nothing accumulates `deltaY` or ignores momentum.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: one step per event, no delta accumulation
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

<!-- done: 5 findings, files read: 10 -->
