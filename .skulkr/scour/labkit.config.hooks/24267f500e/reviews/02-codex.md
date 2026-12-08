## A shared prefix can replace a distinct checkbox label with its section heading
- where: packages/labkit/src/config/stutter.ts:17 (stutters)
- scenario: A section titled Art begins with an Article checkbox → the prefix match lifts the checkbox and renames it Art, although Article identifies a distinct setting that should retain its own row and name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unrestricted prefix matching
- confidence: sure

## Exported groups put encoded option labels in stored defaults
- where: packages/labkit/src/config/toPrefs.ts:59 (defaultsOf)
- scenario: Export a group containing a boolean encoded as "open" and "closed" with an unset default of false → the exported object default stores false at the child key, although the child expects its encoded storage representation and an absent key is what reads as the default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: group defaults use the displayed default of encoded children
- confidence: sure

## Exporting and reimporting a config drops its external condition schema
- where: packages/labkit/src/config/toPrefs.ts:145 (prefsFromConfig)
- scenario: Export a schema declared over a preferences schema with a row shown only when the external view.grid setting is true, then reimport it via f.prefs and resolve it → the external schema is gone and condition validation rejects view.grid.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts
- size: design
- cause: conversion loses the external schema reference
- confidence: sure

## ConfigPath omits writable children of optional records
- where: packages/labkit/src/config/types.ts:336 (ConfigPath)
- scenario: An instrument config has an optional grid record with a size field → setConfig('grid.size', 20) is rejected by TypeScript even when grid is present, though runtime path writes support that field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mixed branching results fail the extends-true test
- confidence: sure

## ValueAtPath loses the type of optional and variant-specific fields
- where: packages/labkit/src/config/types.ts:342 (ValueAtPath)
- scenario: Ask for ValueAtPath<{grid?: {size: number}}, 'grid.size'> → the type is unknown because size is not a key of the whole union with undefined, so it gives no numeric type information about the existing field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path lookup checks common keys of an undistributed union
- confidence: sure

## Visibility helpers ignore the external schema carried by the resolved config
- where: packages/labkit/src/config/visible.ts:105 (isRowVisible), packages/labkit/src/config/visible.ts:122 (isRowEnabled), packages/labkit/src/config/visible.ts:163 (conditionedLeaf)
- scenario: Resolve a schema declared over a preferences group whose grid setting defaults to true, then call isRowVisible(resolved, 'angle', {angle: 0}) for a row conditioned on grid → the helper hides Angle because it reads undefined, while ControlPanel with the same schema and values shows Angle by using the external default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the optional override never falls back to resolved.over
- confidence: sure

## Aliases skip function conditions on intermediate aliases
- where: packages/labkit/src/config/visible.ts:85 (statusAt)
- scenario: A local alias Shortcut points to Basic, which is also an alias and has .enableIf(() => false). Basic is disabled, but Shortcut can still edit the final setting because the data status follows the target to the end and the function pass checks only Shortcut and the final setting.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/alias.ts
- size: function
- cause: intermediate alias paths disappear before predicates are evaluated
- confidence: sure

## Aliased external actions cannot show their pressed state
- where: packages/labkit/src/config/visible.ts:142 (isRowActive)
- scenario: Alias an action in the external schema whose activeIf currently holds → ControlRow renders the target at its external path, but isRowActive looks for an action only in the local schema and reports false, so an active action looks unpressed.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: active lookup uses the local schema for an external target
- confidence: sure

## An externally aliased dialog keeps judging its fields against the saved value
- where: packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)
- scenario: Open an alias to an external object whose Details field is shown when its Mode field is Advanced. Change Mode to Advanced inside the dialog → Details stays absent until Done and reopen. ControlRow passes a target already conditioned against saved values, and the dialog reuses that target and its reader when the draft changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/controls/CompoundRow.tsx
- size: function
- cause: external alias conditions capture the pre-dialog config
- confidence: sure

## A compound dialog can hide a field even though its controlling switch appears on
- where: packages/labkit/src/config/visible.ts:59 (readerOver)
- scenario: An imported object setting defaults to {}, its Enabled child defaults to true, and its Details child is shown when object.enabled is true. Open its dialog → Enabled appears on because the object control supplies the child default, but Details is absent because the condition reads the missing stored key as undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local conditions read raw nested keys without the compound control's fallback
- confidence: sure

## A numeric section title moves the section ahead of earlier rows on export
- where: packages/labkit/src/config/toPrefs.ts:16 (claimSlug)
- scenario: Export a schema with a standalone Name row followed by a row in section "2026" → the section gets the integer key "2026", which enumerates ahead of Name in the exported schema. The editor and a subsequent f.prefs import therefore put it first.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric slugs become integer-index object keys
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
