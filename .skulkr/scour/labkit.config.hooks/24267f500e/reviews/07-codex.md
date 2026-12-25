## An unrelated label such as Flower is lifted into a Flow heading
- where: packages/labkit/src/config/stutter.ts:27 (grownFrom)
- scenario: A section named Flow starts with a boolean named Flower. The suffix check accepts `flow + er`, so `headingLeaf` lifts the switch out of its row and the heading names it Flow. Flower has its own meaning and should keep its row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix match without checking whether the resulting word repeats the heading
- confidence: sure

## Prefs conversion moves sections ahead of loose controls
- where: packages/labkit/src/config/toPrefs.ts:122 (membersOf)
- scenario: Declare a leaf in the Display section followed by a loose leaf. The lab panel draws loose leaves first and then the Display section. Conversion inserts Display before the loose leaf because it walks declaration order and inserts a section at its first member, changing the order in the converted schema.
- evidence: read
- severity: low
- fix:
- size: function
- cause: section insertion follows member declaration order
- confidence: sure

## A matrix loses alias targets when the overlay is declared on its schema
- where: packages/labkit/src/config/visible.ts:38 (aliasTargetsOf)
- scenario: Give a ControlMatrix a resolved schema whose `over` contains the leaf named by a cell alias, and omit the separate `over` prop as the matrix API permits. Visibility checks use `resolved.over`, but the target lookup searches the matrix schema itself, so the cell cannot open the target control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alias lookup omits the resolved schema's overlay fallback
- confidence: sure

## The config source reports an action shortcut as unpressed
- where: packages/labkit/src/config/visible.ts:140 (isRowActive)
- scenario: A schema has a Snap action whose `activeIf` holds and a shortcut alias named `shortcut`. A renderer reading the lab source's state at `shortcut` gets false. The action row resolves the target first and is pressed. With a separate overlay, the helper also looks up `shortcut` unchanged in that overlay even though the action is named `snap`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active-state lookup skips alias resolution
- confidence: sure

## The writer accepts a string for an entry in a numeric config map
- where: packages/labkit/src/config/types.ts:353 (ConfigKeyNamed)
- scenario: Use the numeric `limits` map from the compound rows example as a trial config. The typed writer offers `limits.studio` but accepts `setConfig('limits.studio', 'fast')`. The map key resolves to never because the type tests whether string extends 'studio', so the value type falls back to unknown instead of number.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: index-signature key assignability runs in the wrong direction
- confidence: sure

## A converted action can throw when invoked by a prefs surface
- where: packages/labkit/src/config/toPrefs.ts:47 (leafOf)
- scenario: Convert a schema with `f.action(({ setConfig }) => setConfig('enabled', false))` and render the resulting PrefSection as prefs. The leaf retains the lab callback, but prefs invokes it with only the action path. Pressing the button attempts to call an undefined writer.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts
- size: design
- cause: conversion exposes a lab-only callback under the narrower prefs action contract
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
