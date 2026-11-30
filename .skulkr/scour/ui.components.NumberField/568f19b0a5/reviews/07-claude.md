## UnitField steps on modified keys: Shift+Home / Shift+End (select text) commit the bound, Cmd/Alt/Ctrl+Arrow (caret moves) step the value
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:132 (fieldKey)
- scenario: a bounded field (`minValue={0}`) holding `"42"`; the person presses Shift+Home to select the text before the caret (or Cmd+ArrowUp on macOS to move the caret to the start). `fieldKey` hands `e.key` to `spin` with no look at `shiftKey`/`metaKey`/`ctrlKey`/`altKey`, `spinKey` answers `Home` with `min`, and `spin` calls `onChange(0)`, plus preventDefault: the value is overwritten by a text-selection gesture. Should be: only unmodified (or deliberately chosen modifier) keys spin; selection and caret shortcuts reach the input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: modifiers ignored before spinning
- confidence: likely

## onClear's "field that showed no value to begin with" is tested against the current `value`, not the value typing began from
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:104 (leave)
- scenario: a field that began empty (`value` NaN) with an `onInput` caller that previews into `value`; the person types `5` (onInput(5), caller re-renders with value 5), then deletes it and blurs. `leave` checks `!Number.isNaN(value)` — now 5 — and calls `onClear` instead of reverting (onCancel), contradicting the prop doc ("Not called … for a field that showed no value to begin with"). `began` (typing.current.from, NaN here) is already computed on the line above and is what should be tested.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: checks live value instead of `began`
- confidence: sure

## A UnitField unmounted mid-typing never gives back an `onInput` preview nor commits its draft
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:48 (useUnitTyping)
- scenario: a caller previews `onInput` values into its model (the documented use); the person types `80` in a panel field, then the panel unmounts the field (selection changes by keyboard shortcut, a tab switch, the panel closes) before blur/Enter. Commit and revert live only in `leave`, reached through the input's `onBlur`, and React does not deliver a blur for an element it is removing; there is no unmount cleanup, so the caller is left holding the uncommitted preview with neither `onChange` nor `onInput(from)`/`onCancel`. Should be: unmount either commits or reverts what `onInput` sent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: no unmount path for a pending draft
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

<!-- done: 3 findings, files read: 10 -->
