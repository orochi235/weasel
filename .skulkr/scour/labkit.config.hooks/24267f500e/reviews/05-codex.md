## Exporting a config drops its external preference schema
- where: packages/labkit/src/config/toPrefs.ts:145 (prefsFromConfig)
- scenario: Export a config declared with `f.schema({ angle: f.number(0).showIf({ path: 'view.grid', is: true }) }, { over })`, where only `over` declares `view.grid`. Reading the export with `f.prefs` and resolving it throws for the unknown condition path. The original schema resolves and the exported condition should retain its target.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts, packages/prefs-editor
- size: design
- cause: external schema omitted from the conversion
- confidence: sure

## Exported group defaults store display options as raw values
- where: packages/labkit/src/config/toPrefs.ts:59 (defaultsOf)
- scenario: Round-trip a marked group containing an encoded enum whose displayed default `'normal'` is represented by absent storage and whose stored strings have a different format. Opening the generated object leaf with nothing held starts from its synthesized default containing the raw string `'normal'`. The encoding receives that string and can show the wrong option. The original group leaves the encoded field absent.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: synthesized object default uses display defaults for encoded children
- confidence: sure

## Exporting a group changes the base of group-relative conditions
- where: packages/labkit/src/config/toPrefs.ts:65 (groupOf)
- scenario: Put `enabled` and a row with `.showIf({ from: 'group', path: 'enabled' })` under `grid: f.group(...)`. The original condition reads `grid.enabled`. Export wraps the group in an object leaf and leaves the relative condition intact. When `f.prefs` normalizes the exported PrefSection before rebuilding groups, it resolves that reference to root `enabled`. The imported schema throws if that path is missing, or follows the wrong switch if it exists.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: relative conditions copied after changing their schema context
- confidence: sure

## Conditions cannot read an indexed value from the panel's own lists
- where: packages/labkit/src/config/visible.ts:59 (readerOver), packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)
- scenario: Give a panel a list of numeric stops and a row with `showIf: { path: 'stops.0', above: 0 }`. With `stops: [10]`, the schema describes the first item and accepts the test, but `configValueAt` stops at the array and returns undefined. The row stays hidden even though the first stop is positive.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: condition reads use a writer-oriented plain-record path walk
- confidence: sure

## Conditions on encoded external settings decode the display default as storage
- where: packages/labkit/src/config/visible.ts:57 (readerOver), packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)
- scenario: An external toggle defaults to off and encodes on as a pair, with `read: value => value !== undefined`. Leave the setting unset and gate a panel row on the toggle. The reader substitutes the display default `false` before the judge decodes it, so the row shows as though the toggle were on. The alias target's own conditions use the same fallback. The absent value should reach the encoding, which reads it as off.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: reader substitutes display defaults before decoding
- confidence: sure

## Drafts can bring independently hidden fields back into a compound dialog
- where: packages/labkit/src/config/visible.ts:177 (conditionedLeaf)
- scenario: Open a compound dialog for an object whose row is shown while `options.on` is true. Its object also has an advanced field hidden by a separate false condition. Turn `on` off inside the dialog. The condition walk sees the draft and drops the whole object, so the fallback returns the original leaf with all fields, including the independently hidden advanced field. The panel still shows the dialog because its row reads the saved config. Conditions inside the open dialog should keep applying as its draft changes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditioned fallback when the draft hides the outer row
- confidence: sure

## Active action aliases into external preferences always appear unpressed
- where: packages/labkit/src/config/visible.ts:142 (isRowActive)
- scenario: Add a ControlPanel alias for an external action whose `activeIf` is true. ControlRow resolves the alias and ActionRow asks for pressed state at the target path, but `isRowActive` looks up the action only in the local schema. It returns false for the external target even though that target's condition holds.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: action state lookup ignores the target schema
- confidence: sure

## The single-node visibility helper never resolves group-relative conditions
- where: packages/labkit/src/config/visible.ts:204 (isConfigNodeShown)
- scenario: For a row under `grid` with `.showIf({ from: 'group', path: 'enabled' })`, call the exported helper with that ConfigEntry, its resolved group tree and `{ grid: { enabled: true } }`. It passes the unresolved relative test to the judge, which warns and returns false. The same row is visible through `isRowVisible`, which resolves relative paths before judging.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: annotations judged without their declaring group
- confidence: sure

## A compact row with an unrelated prefix can lose its label
- where: packages/labkit/src/config/stutter.ts:17 (stutters)
- scenario: Put a first-row `Pan` switch in a section titled `Panel`. The shared prefix makes it a supposed repeated heading, so the switch moves into the heading and is named `Panel`. The switch should retain its distinct `Pan` label as an ordinary row.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: prefix match mistaken for word derivation
- confidence: sure

## Numeric property keys disappear from the typed config paths
- where: packages/labkit/src/config/types.ts:336 (ConfigPath)
- scenario: Declare `f.schema({ channels: f.group({ 0: f.number(1), 1: f.number(2) }) })`. Runtime resolution and writes use the paths `channels.0` and `channels.1`, but TypeScript infers numeric keys and the mapped type discards them. The typed trial setter rejects both usable paths.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: string-only key intersection drops numeric keys
- confidence: sure

## Typed config writes accept wrong values for variant-specific fields
- where: packages/labkit/src/config/types.ts:346 (ValueAtPath)
- scenario: For a config type `{ shape: { kind: 'rect'; width: number } | { kind: 'circle'; radius: number } }`, `ConfigPath` includes `shape.width`, but `ValueAtPath` tests the width key against the union as a whole and returns `unknown`. The typed trial setter accepts `setConfig('shape.width', 'wide')`, which can put a string in a numeric field.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: value path lookup fails to distribute across union members
- confidence: sure

## Updating an instrument's config schema in place leaves the trial on the old schema
- where: packages/labkit/src/config/useConfigSchema.ts:32 (useConfigSchema)
- scenario: Replace a mutable instrument spec's `config` with a new schema of the same config type, then rerender with the same instrument and rules. For example, replace a numeric field's range after switching devices. The memo still returns the old range even though it reads `instrument.config` to resolve the schema. Replacing the schema reference should update the controls.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: memo tracks the instrument identity instead of the schema identity
- confidence: sure

## Sectioned object fields bypass the visibility helper's hidden flag
- where: packages/labkit/src/config/visible.ts:112 (isRowVisible)
- scenario: Put a hidden field `internal` under a section inside an object leaf `options`. Call `isRowVisible(resolved, 'options.internal', config)`. Sections add nothing to the value path, but the static-flag lookup looks only for direct child keys, so it misses this field and returns true by its condition status. The helper should return false unless `showHidden` is set.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: static visibility lookup does not traverse object sections
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts

<!-- done: 13 findings, files read: 7 -->
