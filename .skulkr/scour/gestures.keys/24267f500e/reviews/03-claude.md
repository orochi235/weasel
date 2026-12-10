## Space/Enter/arrow ownership ignores open shadow roots, though `isEditableTarget` reads through them
- where: packages/gestures/src/ui/keyOwner.ts:52 (activatesFocusedControl), :64 (stepperOwnsKey), :70 (selectOwnsKey)
- scenario: a `<button>`, `<select>`, checkbox or range input inside a web component's open shadow root is focused; the routing keyboard channel (`packages/routing/src/interactions/dispatcher/channels/keyboard.ts:75`) listens above the host, so `e.target` is retargeted to the host element. `isEditableTarget` follows `target.shadowRoot.activeElement` to the real field, but `activatesFocusedControl`/`selectOwnsKey`/`stepperOwnsKey` test the host itself, which matches none of their selectors → `focusedControlOwnsKey` is false, a page-level Space/Enter/arrow binding fires and cancels the button's activation or the select's navigation. Should resolve the focused element through the shadow root the same way `isEditableTarget` does (one helper both use).
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: e.target used without shadow-root descent; two answers to "which element owns the key"
- confidence: likely

## `keyLegendFromKey` looks up named keys case-sensitively while the matcher matches keys case-insensitively
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:195 (keyLegendFromKey)
- scenario: a binding written `{ kind: 'key', key: 'enter' }` (or `'escape'`, `'tab'`, `'arrowup'`, `'delete'`, `'shift'`) matches the Enter keystroke, since `matchKey` lowercases both sides (`packages/gestures/src/ui/match.ts:78`), but its legend is `getOwn(NAMED_KEY, 'enter')` → miss, `MOD_KEYS` miss → label `'enter'` instead of `↵`/`Enter`; `'arrowup'` prints `arrowup` instead of `↑`. Only `Esc` and `Space` are case-folded (via `eventKeyName`). The legend should read named keys in any case, as the matcher does.
- evidence: read
- severity: low
- size: function
- cause: case-sensitive table lookup vs case-insensitive match
- confidence: sure

## `keyLegendFromCode` prints numpad and legacy OS-key codes as raw code names
- where: packages/gestures/src/ui/keyLegendFromCode.ts:30 (keyLegendFromCode)
- scenario: a `code`-bound shortcut on the numpad (`Numpad1`, `NumpadAdd`, `NumpadSubtract`, `NumpadMultiply`, `NumpadDecimal`) falls through to `keyLegendFromKey(code)` → label `'Numpad1'`/`'NumpadAdd'`, where the key prints `1`/`+`. Only `NumpadEnter` is mapped. Likewise `OSLeft`/`OSRight` (the code Firefox before 118 reports for the Windows/Super key) is not in `MOD_CODES` and prints `'OSLeft'` instead of `⊞`.
- evidence: read
- severity: low
- size: line
- cause: incomplete code tables
- confidence: sure

## ARIA slider/radio widgets don't own their arrow keys while the native range and radio inputs do
- where: packages/gestures/src/ui/keyOwner.ts:62 (stepperOwnsKey)
- scenario: focus on a `[role="slider"]` (or a `[role="radio"]` in a radiogroup) and press ArrowLeft: `stepperOwnsKey` returns false because it checks only `isInputElement` with `type` `range`/`radio`, so a page-level arrow binding (nudge selection) fires alongside the widget's own step. The same file already treats ARIA roles as equivalent to native controls for Space/Enter (`[role="checkbox"]`, `[role="radio"]`, `[role="switch"]` in `ACTIVATED_BY_SPACE`), so the native/ARIA question is answered two ways.
- evidence: read
- severity: low
- size: function
- cause: native-only check in stepperOwnsKey
- confidence: likely

## Files read
packages/gestures/src/ui/inputEvent.ts
packages/gestures/src/ui/keyLegendFromCode.ts
packages/gestures/src/ui/keyLegendsFromMods.ts
packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts

<!-- done: 4 findings, files read: 7 -->
