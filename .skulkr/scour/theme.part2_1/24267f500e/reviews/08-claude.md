# Findings: theme.part2_1

## tokenLeafKind picks a non-dimension numeric token's unit from whichever selection comes first, so a bare `0` makes the kind depend on axis order
- where: packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)
- scenario: a `duration` token that is `0` at one axis value (e.g. reduced motion) and `150ms` at the others. When the `0` selection is first in `row.css`, `unit` is `''`. `150ms` then fails `r.unit === unit`, and the `isBareZero` escape is closed because `unit === ''`, so the leaf becomes a `string`. Put the `0` selection anywhere but first and the leaf is a `number` in `ms`, with `0` accepted as a bare zero. The kind of the same token's pref changes with the order of the axis values. The `dimension` branch already avoids this by taking the unit from the first value that isn't a bare zero. The other numeric types should do the same.
- evidence: read
- severity: low
- size: line
- cause: unit taken from read[0] instead of first non-bare-zero value
- confidence: sure

## Files read
packages/theme/src/hooks/controls.ts
packages/theme/src/hooks/frame.ts
packages/theme/src/hooks/panels.ts
packages/theme/src/index.ts
packages/theme/src/inherited.module.css
packages/theme/src/numeric.module.css
packages/theme/src/panel.ts
packages/theme/src/pbt.fixture.ts
packages/theme/src/prefs.ts
packages/theme/src/prefs/leaf.ts
packages/theme/src/prefs/pins.ts
packages/theme/src/prefs/schema.ts

<!-- done: 1 findings, files read: 12 -->
