## Exported groups put decoded defaults into encoded members' storage
- where: packages/labkit/src/config/toPrefs.ts:59 (defaultsOf)
- scenario: Convert a group with an encoded Italic toggle whose display default is false and whose storage is a font-style string or an absent field. The exported object leaf's default contains `italic: false`, so resetting or materializing that object can write a boolean into a field whose unset storage should be absent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: copies display defaults into a stored object
- confidence: sure

## Exporting and reimporting a schema loses its external condition targets
- where: packages/labkit/src/config/toPrefs.ts:146 (prefsFromConfig)
- scenario: Resolve `f.schema` with `over` defining `view.grid` and an Angle row whose condition reads `view.grid`. Pass the exported section to `f.prefs` and resolve it again. The condition survives but the external schema does not, so the second resolve rejects the now-unknown path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts
- size: design
- cause: conversion drops the external schema reference
- confidence: sure

## A distinct row label can disappear because it starts with the heading's letters
- where: packages/labkit/src/config/stutter.ts:17 (stutters)
- scenario: Put a first boolean row named Carpet under a Car heading. The prefix match reports a repeated label and headingLeaf moves the checkbox into the title, where the control is named Car. Carpet is a distinct label and should remain a row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw prefix match treats unrelated words as variants
- confidence: sure

## Conditions on unset encoded external settings decode a display default as stored data
- where: packages/labkit/src/config/visible.ts:57 (readerOver)
- scenario: An external switch has display default true and an encoding that reads absent storage or the string `'on'` as true. With no stored key, an Angle row testing the switch for true is hidden, although the external control reads as on. prefReader supplies the display default true, then prefJudge passes that boolean through the decoder as though it were stored. The alias target judge at line 35 has the same problem for conditions inside the external schema.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: fills encoded storage with a decoded default before judging
- confidence: sure

## Aliases of external actions lose their pressed state
- where: packages/labkit/src/config/visible.ts:142 (isRowActive)
- scenario: An alias displays an action from the external schema and the action's `activeIf` holds. ControlRow passes the external target path to ActionRow, but isRowActive searches the local schema for that path, so it reports false if the path is absent locally or uses the wrong action if the path overlaps.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: active-state lookup ignores the displayed action's schema
- confidence: sure

## Visibility helpers ignore the external schema already carried by a resolved config
- where: packages/labkit/src/config/visible.ts:74 (statusAt)
- scenario: Declare `f.schema` with `{ over }` where the external Grid switch defaults to true, and gate Angle on that switch. After resolving, `isRowVisible(resolved, 'angle', { angle: 0 })` returns false while ControlPanel with the same inputs shows Angle because it forwards `resolved.over`. The corresponding enabled, active, and compound condition helpers also require the caller to supply the same schema again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional schema argument does not fall back to resolved metadata
- confidence: sure

## Conditions on absent object fields disagree with their displayed defaults
- where: packages/labkit/src/config/visible.ts:58 (readerOver)
- scenario: Open a compound object from an older record `{ style: {} }`, after adding a boolean field `style.grid` defaulting to true and gating a second field on it. The dialog shows the Grid checkbox as checked via the field default, but hides the dependent field because its condition reads raw undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local condition reads skip the defaults used by object controls
- confidence: sure

## Numeric schema keys cannot be addressed through the typed instrument writer
- where: packages/labkit/src/config/types.ts:336 (ConfigPath)
- scenario: Build `f.schema({ 0: f.number(1) })`. Resolution and the controls use the string path `'0'`, but `ConfigPath<ConfigOf<typeof schema>>` is never because TypeScript infers a numeric key and the path type intersects it with string. The instrument's typed setConfig cannot write the setting. ValueAtPath has the related string-to-numeric key mismatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path types discard numeric property keys
- confidence: sure

## Typed paths stop at optional object values
- where: packages/labkit/src/config/types.ts:336 (ConfigPath)
- scenario: Give an instrument a custom field typed `{ size: number } | undefined`. The config path writer can reach `style.size` and creates the intermediate record when absent, but the public path type rejects the path because `Branching` yields true or false and that union does not extend true. ValueAtPath also loses the nested type when checking keys of the optional value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: optional branches are checked as an undivided union
- confidence: sure

## Replacing an instrument's config leaves its resolved controls stale
- where: packages/labkit/src/config/useConfigSchema.ts:32 (useConfigSchema)
- scenario: Keep the same instrument instance, assign a replacement to its writable `config` property, and rerender under the same lab rules. The hook returns the old resolved controls because the instrument and rules identities did not change, even though the schema it reads changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: memo tracks the instrument identity instead of its schema
- confidence: sure

## A hidden object field can look visible when it sits under a section
- where: packages/labkit/src/config/visible.ts:112 (isRowVisible)
- scenario: Import a PrefObject with an Advanced section containing a field `grid` marked hidden. Query the field's real dotted path `style.grid` with showHidden false. The data-condition walk reaches the field through the section, but the static check uses schemaNodeAt, which only looks for a direct child keyed grid. With no showIf, the helper reports true even though the field is marked hidden.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/path.ts
- size: function
- cause: static visibility lookup does not traverse pathless sections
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
