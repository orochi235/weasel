## focusedControlOwnsKey ignores a control inside an open shadow root, though isEditableTarget looks through it
- where: packages/gestures/src/ui/keyOwner.ts:52 (activatesFocusedControl), also selectOwnsKey :71 and stepperOwnsKey :64
- scenario: a `<button>` (or checkbox, `<select>`, range input) inside a web component's open shadow root has focus; Space is pressed. A listener outside the shadow tree (routing's keyboard channel, `channels/keyboard.ts:75`) sees `e.target` retargeted to the shadow host, a custom element that matches none of the selectors, so `focusedControlOwnsKey` answers false and the canvas claims Space (held-space pan) and prevents the button's activation. `isEditableTarget` on the same event descends into `target.shadowRoot.activeElement` and answers for the real field, so the two ownership questions are decided against different elements.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: target not resolved through shadow roots, unlike isEditableTarget
- confidence: likely

## keyLegendFromCode drops a lowercase letter label for a letter key
- where: packages/gestures/src/ui/keyLegendFromCode.ts:30 (keyLegendFromCode)
- scenario: `keyLegendFromCode('KeyZ', { labels: { z: 'Я' } })` — the doc says labels answer "as it does for keyLegendFromKey", and `keyLegendFromKey('z', { labels: { z: 'Я' } })` gives `Я`. But the code passes the uppercase capture `'Z'` to `keyLegendFromKey`, which looks up `'Z'`, `'Z'` and `'Z'.toUpperCase()` — never `'z'` — so the result is `Z`. `KeyboardEvent.key` for an unshifted letter is lowercase, which is how the labels option documents keys (`z`), so a layout table keyed that way is ignored for every code-named letter.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendFromCode.ts (pass the lowercase letter), or keyLegendsFromMods.ts:195 (also try `key.toLowerCase()`)
- size: line
- cause: uppercased key passed; override lookup only upcases
- confidence: sure

## keyLegendFromCode ignores a label keyed by a modifier's KeyboardEvent.key
- where: packages/gestures/src/ui/keyLegendFromCode.ts:28 (keyLegendFromCode)
- scenario: `keyLegendFromCode('ShiftLeft', { labels: { Shift: 'Umschalt' } })` returns `⇧`, while `keyLegendFromKey('Shift', { labels: { Shift: 'Umschalt' } })` returns `Umschalt`. The doc promises the code path answers labels "then as it does for keyLegendFromKey", but the modifier branch goes straight to `keyLegendsFromMods`, which only reads labels by logical name (`shift`), skipping the key-name lookup.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendFromCode.ts (map the code to its key name `Shift`/`Control`/`Alt`/`Meta` and call keyLegendFromKey)
- size: line
- cause: modifier branch bypasses keyLegendFromKey's label lookup
- confidence: sure

## keyLegendFromCode prints numpad keys as their raw code
- where: packages/gestures/src/ui/keyLegendFromCode.ts:31 (keyLegendFromCode)
- scenario: `keyLegendFromCode('Numpad5')` → `{ label: 'Numpad5' }`, `NumpadAdd` → `'NumpadAdd'`, `NumpadDecimal` → `'NumpadDecimal'`. Only `NumpadEnter` is mapped; a binding by numpad code (common for zoom/view shortcuts) draws the DOM code name instead of the `5` / `+` the key bears.
- evidence: read
- severity: low
- size: function
- cause: numpad codes missing from the code→legend table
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
