## keyLegendFromCode ignores a lowercase letter label, the form KeyLegendOptions.labels documents
- where: packages/gestures/src/ui/keyLegendFromCode.ts:31 (keyLegendFromCode), packages/gestures/src/ui/keyLegendsFromMods.ts:193 (keyLegendFromKey)
- scenario: `labels` is documented as keyed by `KeyboardEvent.key`, with `z` as its example. A layout table `{ z: 'Я' }` gives `keyLegendFromKey('z', { labels })` → `Я`. But `keyLegendFromCode('KeyZ', { labels })` calls `keyLegendFromKey('Z')`, which tries `labels['Z']` as raw, as `key` and as `toUpperCase()`, and never tries `'z'`, so it draws `Z`. In the same way `keyLegendFromKey('Z')` (a shifted letter, or a shortcut written `key: 'Z'`) misses a `z` entry. The same table gives two different answers for one key.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: one-char label lookup tries upper case only, never lower case
- confidence: sure

## keyLegendFromCode does not use a label keyed by a modifier's KeyboardEvent.key
- where: packages/gestures/src/ui/keyLegendFromCode.ts:29 (keyLegendFromCode)
- scenario: `labels: { Meta: 'Super' }`. `keyLegendFromKey('Meta', { labels })` → `Super`, because it tries `labels[raw]` before mapping to the modifier. `keyLegendFromCode('MetaLeft', { labels })` goes straight to `keyLegendsFromMods([{ name: 'meta' }])`, which only reads `labels.meta`, so it draws `⊞`/`⌘`. The doc says the code path answers "as it does for keyLegendFromKey", and it doesn't for modifier keys.
- evidence: read
- severity: low
- size: line
- cause: modifier codes bypass keyLegendFromKey's key-name label lookup
- confidence: sure

## keyLegendFromKey draws German ß as "SS"
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:197 (keyLegendFromKey)
- scenario: `keyLegendFromKey('ß')`, from a shortcut bound to the ß key on a German layout, or from `keyLegendFromCode('Minus', { labels })` when a layout table hands back nothing. `key.length === 1`, and `'ß'.toUpperCase()` is `'SS'`, so the keycap reads `SS`. The physical key is printed `ß`. Other characters whose uppercase is longer than one character (`ŉ`, `ǰ`, ligatures) do the same.
- evidence: read
- severity: low
- size: line
- cause: toUpperCase used without checking the result is still one character
- confidence: sure

## keyLegendFromKey reads named keys case-sensitively, though the matcher reads them in any case
- where: packages/gestures/src/ui/keyLegendsFromMods.ts:196 (keyLegendFromKey)
- scenario: `KeySpec.key` is matched case-insensitively (spec.ts), so a binding `{ key: 'enter' }` or `{ key: 'arrowup' }` fires on Enter or ArrowUp. Its legend looks up `NAMED_KEY['enter']`, which doesn't exist, and prints the raw `enter` / `arrowup` where it should print `↵` / `↑`. The same goes for a `MOD_KEYS` lookup on `shift`. Only `Esc` and `Space` go through `eventKeyName`'s any-case table.
- evidence: read
- severity: low
- size: function
- cause: NAMED_KEY/MOD_KEYS lookup is exact-case
- confidence: sure

## keySpecRoute returns null for a spec spelled `Esc` or `space`, though the route grammar can spell it
- where: packages/gestures/src/ui/keySugar.ts:95 (readsBack)
- scenario: `keySpecRoute({ kind: 'key', key: 'Esc' })` builds `[*:*] keyDown(Esc)`. That parses back to `key: 'Escape'` (through `eventKeyName`), and `back.key === k` compares `'Escape'` with `'Esc'`, so it returns `null`. The host is then told the spec can't be written as a route. A spec with key `'space'` does the same (it reads back as `' '`). Both specs match the same keystrokes as the route, so the round-trip check should compare `eventKeyName(k)` with `back.key`.
- evidence: read
- severity: low
- size: line
- cause: round-trip compares spellings, not normalized key names
- confidence: sure

## Files read
packages/gestures/src/ui/inputEvent.ts
packages/gestures/src/ui/keyLegendFromCode.ts
packages/gestures/src/ui/keyLegendsFromMods.ts
packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts

<!-- done: 5 findings, files read: 7 -->
