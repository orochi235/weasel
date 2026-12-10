## focusedControlOwnsKey / activatesFocusedControl read the shadow host, while isEditableTarget reads the shadow root's focused element
- where: packages/gestures/src/ui/keyOwner.ts:52 (activatesFocusedControl), also :63 (stepperOwnsKey), :69 (selectOwnsKey)
- scenario: a `<button>`, checkbox, `<select>` or range input inside an open shadow root (any web component), focused; Space or Enter pressed. The dispatcher's window keydown (`packages/routing/src/interactions/dispatcher/channels/keyboard.ts:75`) sees `e.target` retargeted to the host element. `isEditableTarget` follows `shadowRoot.activeElement` for exactly this case, but `activatesFocusedControl` matches `e.target` (the host) against `button, …`, gets false, and a page-level Space/Enter (or arrow, for a range/select/radio) binding claims the key and cancels the control's own activation. Should resolve the shadow root's focused element (or `composedPath()[0]`) as `isEditableTarget` does.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: shadow retargeting handled in one of two owner checks
- confidence: sure

## keyLegendFromKey / keyLegendFromCode miss a lowercase letter label for an uppercase key
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:195 (keyLegendFromKey); packages/gestures/src/ui/keyLegendFromCode.ts:30
- scenario: `opts.labels = { z: 'Я' }` (labels are documented as keyed by `KeyboardEvent.key`, example `z`). `keyLegendFromKey('z', opts)` gives `Я`, but `keyLegendFromCode('KeyZ', opts)` calls `keyLegendFromKey('Z')`, which looks up `'Z'` (raw, key, and `toUpperCase()`) and never `'z'`, so it prints `Z`. Same for a shortcut spelled with an uppercase key (`key('Mod+Z')` / `{ key: 'Z' }`, matched case-insensitively). One key, two labels depending on how it was spelled.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: override lookup tries uppercase but not lowercase
- confidence: sure

## Files read
packages/gestures/src/ui/inputEvent.ts
packages/gestures/src/ui/keyLegendFromCode.ts
packages/gestures/src/ui/keyLegendsFromMods.ts
packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts

<!-- done: 2 findings, files read: 7 -->
