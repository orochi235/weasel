## focusedControlOwnsKey ignores a control inside an open shadow root, though isEditableTarget descends into one
- where: packages/gestures/src/ui/keyOwner.ts:52 (activatesFocusedControl), :70 (stepperOwnsKey), :76 (selectOwnsKey)
- scenario: a web component with an open shadow root holds a `<button>` (or `<select>`, checkbox, range). Focus it and press Space. The keyboard channel listens above the component (packages/routing/src/interactions/dispatcher/channels/keyboard.ts:75), so `e.target` is the shadow host. `isEditableTarget` follows `target.shadowRoot.activeElement` to the real field, but `activatesFocusedControl` runs `t.matches(...)` on the host, which matches nothing. A page binding on Space (hold Space to pan) claims the key and cancels the button's activation. Arrow keys on a shadow `<select>` or range are claimed the same way. These should answer for the focused element inside the root, as `isEditableTarget` does.
- evidence: read
- severity: medium
- size: function
- cause: shadow-root retargeting handled only in isEditableTarget
- confidence: likely

## keyLegendFromCode and keyLegendFromKey miss a label keyed by a lowercase letter when given an uppercase one
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:195 (keyLegendFromKey); reached from packages/gestures/src/ui/keyLegendFromCode.ts:31
- scenario: `KeyLegendOptions.labels` is documented as keyed by `KeyboardEvent.key`, with `z` as its example. `keyLegendFromKey('z', { labels: { z: 'Я' } })` gives `Я`, because a one-character key is also looked up uppercased. But `keyLegendFromCode('KeyZ', { labels: { z: 'Я' } })` calls `keyLegendFromKey('Z')`, which looks up `Z` twice and never `z`, so it prints `Z`. The same thing happens for a shortcut whose key is written uppercase. Both cases should look up both cases of a one-character key.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: case fold only goes lower→upper
- confidence: sure

## keyLegendFromCode skips labels keyed by a modifier's KeyboardEvent.key
- where: packages/gestures/src/ui/keyLegendFromCode.ts:28 (keyLegendFromCode)
- scenario: The doc says labels are looked up by code first, "then as it does for keyLegendFromKey". `keyLegendFromKey('Shift', { labels: { Shift: 'Umschalt' } })` prints `Umschalt`. `keyLegendFromCode('ShiftLeft', { labels: { Shift: 'Umschalt' } })` goes straight to `keyLegendsFromMods([{ name: 'shift' }])`, which reads only `labels.shift`, so it prints `⇧`. Control, Alt and Meta behave the same way. The same labels table should label the same key the same way through either entry point.
- evidence: read
- severity: low
- size: line
- cause: modifier codes bypass keyLegendFromKey's lookups
- confidence: sure

## keyLegendFromCode prints numpad keys as their raw code
- where: packages/gestures/src/ui/keyLegendFromCode.ts:29-33 (keyLegendFromCode)
- scenario: `KeySpec.code` accepts any physical key, and `NumpadEnter` is special-cased. `Numpad1`, `NumpadAdd`, `NumpadSubtract` and `NumpadDecimal` are not: they fall through to `keyLegendFromKey(code)` and the keycap reads `Numpad1` / `NumpadAdd` where the key prints `1` / `+`. They should map like Digit and PRINTED codes do.
- evidence: read
- severity: low
- size: line
- cause: numpad codes missing from the code→legend tables
- confidence: sure

## Files read
packages/gestures/src/ui/inputEvent.ts
packages/gestures/src/ui/keyLegendFromCode.ts
packages/gestures/src/ui/keyLegendsFromMods.ts
packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts

<!-- done: 4 findings, files read: 7 -->
