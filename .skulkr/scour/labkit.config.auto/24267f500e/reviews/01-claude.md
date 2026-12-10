## A bare `AUTO` written at a group with no auto leaf beneath it adds the group's own path to the auto set
- where: packages/labkit/src/config/autoConfig.ts:163 (applyConfigWrite)
- scenario: config `{ grid: { size: 8, gap: 2 } }`, autoPaths `[]`; `applyConfigWrite(config, [], 'grid', AUTO)` (a store `setConfig('grid', AUTO)`, or panelAuto's `pinning` at panelAuto.ts:77). The group check is `isAuto(value) && autoPaths.some(p => p.startsWith('grid.'))`, which is false when nothing under `grid` is auto yet, so it falls to `[...filter, ...unpin]` with `unpin = ['grid']` (withoutAuto pushed the path itself). Result: autoPaths `['grid']`, a non-leaf. The doc says a bare `AUTO` at a group path changes nothing. The stray entry is never cleared: a later write at `grid.size` keeps it (`under('grid')` tests `p === 'grid.size' || p.startsWith('grid.size.')`), and it's persisted with the trial's auto set. Whether `path` is a group is decided from the auto set instead of from the value held there (`isRecord(held)`), so the two give different answers.
- evidence: read
- severity: low
- size: line
- cause: group-ness inferred from autoPaths rather than the held value
- confidence: sure

## `defaults()` writes a key for every value-less node (action, label, separator, alias)
- where: packages/labkit/src/config/builder.ts:247 (shapeDefaults)
- scenario: `f.schema({ n: f.number(1), go: f.action(...), note: f.label('x') })`. `defaults()` returns `{ n: 1, go: undefined, note: undefined }`. These nodes "hold no value" (compound.ts:22–41), but shapeDefaults copies every non-branch entry's `default`. The instrument's starting config (`defineInstrument.ts:21`) then carries own keys that no leaf owns. An alias's key shows up as a config key next to the leaf it aliases, and anything that enumerates the config (an export or a diff, `Object.keys`) lists them. They should be skipped like branches that hold nothing.
- evidence: read
- severity: low
- size: line
- cause: shapeDefaults does not skip value-less node kinds
- confidence: likely

## Files read
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/builder.ts

<!-- done: 2 findings, files read: 5 -->
