## A shared prefix can move an unrelated control into a heading
- where: packages/labkit/src/config/stutter.ts:17 (stutters)
- scenario: A compact first row labeled “Carpet” in a “Car” section is treated as a repeated heading. The panel lifts its control into the heading, where the “Car” title takes the place of the visible “Carpet” row label. A shared prefix alone should leave a separately named control in its own row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unqualified prefix matching
- confidence: sure

## A converted schema loses the external settings its conditions read
- where: packages/labkit/src/config/toPrefs.ts:146 (prefsFromConfig)
- scenario: Resolve a schema declared with `{ over }` and a row shown by `{ path: 'preferencesFlag', is: true }`, where only the external schema defines that flag. Round-trip the result through `f.prefs(prefsFromConfig(resolved))` and resolve again. The external schema is gone, so condition validation throws for the missing path. The original resolves successfully.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts
- size: function
- cause: external schema omitted from the conversion
- confidence: sure

## Group defaults store display options for encoded children
- where: packages/labkit/src/config/toPrefs.ts:59 (defaultsOf)
- scenario: Convert a group containing an encoded boolean whose display default is true and whose decoder treats only the stored string `'italic'` or an absent value as true. The generated object leaf defaults to a record holding boolean `true`, which the decoder reads as false. The group should keep the child unset so the encoding supplies its declared default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: group default copies display defaults into stored values
- confidence: sure

## Conditions cannot read an entry from a local list
- where: packages/labkit/src/config/visible.ts:59 (readerOver), packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)
- scenario: A row has `showIf({ path: 'levels.0', above: 3 })` and the local config holds `{ levels: [5] }` for a numeric list. Schema validation accepts the path and the predicate should hold. The condition reader stops at the array and passes undefined to the numeric test. A local alias of the row uses the same plain-record reader.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: condition reads use the config branch walker for compound values
- confidence: sure

## Group-relative action conditions read a root setting
- where: packages/labkit/src/config/visible.ts:142 (isRowActive)
- scenario: Supply a resolved group to the panel with an action inside `tools` whose `activeIf` is `{ from: 'group', path: 'armed' }` and whose sibling `armed` is true. The pressed-state reader takes the condition from the unnormalized leaf and reads root `armed`. With no root `armed`, the button stays unpressed while `tools.armed` is true.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active condition bypasses group-relative path resolution
- confidence: sure

## Actions reached through an external alias lose their pressed state
- where: packages/labkit/src/config/visible.ts:142 (isRowActive)
- scenario: An instrument has `f.alias('toggleGrid')` and the external prefs schema has action `toggleGrid` with `activeIf: { path: 'grid' }`. With grid on, the panel draws the external action at the target path, then asks for its pressed state using only the instrument's schema. It returns false when that path exists only externally. The external action should show its pressed state in both surfaces.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: action status looks up the target in the local schema
- confidence: sure

## External alias dialogs judge fields against the saved value
- where: packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)
- scenario: An alias opens a dialog for an external object whose `size` field is shown only when its `expanded` field is true. Toggle expanded in the dialog from false to true. The dialog receives the already filtered target and condition callbacks closed over the saved config. Size stays absent until the user saves and reopens, although the dialog's draft now satisfies the condition.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/controls/CompoundRow.tsx
- size: function
- cause: alias target filtering and judge are bound before the draft exists
- confidence: sure

## The schema walk and panel disagree on group-relative visibility
- where: packages/labkit/src/config/visible.ts:204 (isConfigNodeShown)
- scenario: A nested row declares `showIf({ from: 'group', path: 'armed' })` and its sibling `armed` is true. The panel resolves the test to the sibling's full path, while Forge's schema walk calls `isConfigNodeShown` with the raw annotation. With no root `armed`, Forge reports the row hidden even though the panel draws it.
- evidence: read
- severity: medium
- fix: packages/forge/src/protocol/schema.ts, packages/forge/src/frame/index/variants.ts
- size: function
- cause: the schema-walk helper judges unresolved annotations without the node path
- confidence: sure

## A typed nested write can replace a Date with a plain object
- where: packages/labkit/src/config/types.ts:319 (Branching), packages/labkit/src/config/types.ts:336 (ConfigPath)
- scenario: An instrument declares `when: f.custom('date', new Date())`. The public path and value types accept `setConfig('when.getTime', () => 0)`. The write helper treats the Date as an atomic value and replaces it with a plain object containing only getTime, so subsequent calls such as `config.when.toISOString()` throw. A Date's members should be excluded from writable config paths.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: any non-array object is typed as a writable config branch
- confidence: sure

## Numeric schema keys are excluded from typed writes
- where: packages/labkit/src/config/types.ts:337 (ConfigPath), packages/labkit/src/config/types.ts:348 (ValueAtPath)
- scenario: Declare `f.schema({ 2026: f.number(1) })`. Schema resolution and the panel use the string path `'2026'` and can write it, but an instrument's typed `setConfig('2026', 2)` fails to compile because the inferred key is the number literal 2026. The typed writer should accept the same path and require a number there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path types discard numeric keys instead of using their string form
- confidence: sure

## Numbered section headings reorder the converted schema
- where: packages/labkit/src/config/toPrefs.ts:22 (claimSlug)
- scenario: Declare a “General” section followed by one labeled “2026”. Conversion uses `general` and `2026` as the members' keys. Object enumeration puts the integer-index key first, so the schema editor and the `f.prefs` round trip put “2026” before “General”. A generated section identifier should preserve the original section order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generated section key can be an integer index
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts

<!-- done: 11 findings, files read: 7 -->
