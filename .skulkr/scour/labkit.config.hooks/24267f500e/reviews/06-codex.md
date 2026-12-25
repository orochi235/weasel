## Nested union paths lose their value type when a sibling variant lacks the path
- where: packages/labkit/src/config/types.ts:362 (ValueAtPathIn)
- scenario: For `{ shape: { params: { radius: number } } | { params: { width: number } } }`, the typed trial writer accepts `setConfig('shape.params.radius', 'large')`. The width variant contributes `unknown` at the recursive step, absorbing the radius variant's `number`. The writer should require a number.
- evidence: read
- severity: medium
- size: line
- cause: public unknown fallback applied inside union traversal
- confidence: sure

## Stutter detection treats distinct labels as inflections
- where: packages/labkit/src/config/stutter.ts:31 (grownFrom)
- scenario: A “Corn” section whose first row is a boolean labeled “Corner” warns of a repeated heading and lifts the control into the heading, dropping its distinct visible label. The suffix check accepts `corn + er` without distinguishing the unrelated words.
- evidence: read
- severity: low
- size: function
- cause: suffix matching without distinguishing unrelated words
- confidence: sure

## Numeric row keys move ahead of earlier sections on prefs export
- where: packages/labkit/src/config/toPrefs.ts:126 (membersOf)
- scenario: Export a config whose key `0` is in a named section and whose key `1` is an unsectioned row. The section is opened first, but its slug is an ordinary string and the prefs members enumerate `1` first. The editor and round trip lose the ordering of the section relative to the unsectioned row.
- evidence: read
- severity: low
- size: design
- cause: integer members enumerate before section slugs
- confidence: sure

## Row activity fails to follow an alias at its own path
- where: packages/labkit/src/config/visible.ts:140 (isRowActive)
- scenario: With an action `snap` whose `activeIf` holds, ask for the row activity of `shortcut: f.alias('snap')`. With an external target the lookup asks that schema for `shortcut`, and with a local target it rejects the alias as a non-action. The row's activity should follow `snap` in both cases, as the prefs condition walk's alias activity does. Looking up the target path directly succeeds, which hides the discrepancy in callers that already dereference aliases.
- evidence: read
- severity: low
- size: function
- cause: action lookup uses alias path instead of resolving its target
- confidence: sure

## Schema-walk visibility ignores conditions supplied by config rules
- where: packages/labkit/src/config/visible.ts:227 (isConfigNodeShown)
- scenario: A config rule contributes `showIf: { path: 'advanced' }` to an otherwise unannotated leaf. With `advanced: false`, the resolved panel hides it, but a shape walk calling `isConfigNodeShown` with that resolved group still reports it as shown because the helper reads only the builder annotations. The walk should honor the condition the rule settled.
- evidence: read
- severity: medium
- size: function
- cause: condition taken from unresolved annotations
- confidence: sure

## Numeric index-signature paths accept values of any type
- where: packages/labkit/src/config/types.ts:354 (ConfigKeyNamed)
- scenario: A trial with config type `{ weights: Record<number, number> }` accepts the valid path `weights.0`, but also accepts writing a string there. The key lookup tests whether every string of type `\${number}` extends the single segment `'0'`, so the lookup misses and the value type falls back to `unknown`.
- evidence: read
- severity: medium
- size: line
- cause: key-pattern assignability tested in reverse
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts
<!-- done: 6 findings, files read: 7 -->
