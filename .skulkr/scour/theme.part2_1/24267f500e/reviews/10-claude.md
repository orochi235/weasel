# Findings: theme.part2_1

## tokenLeafKind picks a duration's leaf kind by which selection enumerates first when one value is a bare `0`
- where: packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)
- scenario: a `duration` token (or a `number`-typed one with a unit) resolves to `0` at one axis selection and `150ms` at another, e.g. a reduced-motion axis value. Only a `dimension` takes its unit from the first non-zero value; every other numeric type takes `read[0]?.unit`. If the `0` selection comes first, `unit` is `''`, `150ms` fails the check (the bare-zero exemption needs `unit !== ''`), and the token becomes a `string` leaf. If `150ms` comes first, `unit` is `ms`, the `0` passes as a bare zero, and the token becomes a `number` leaf in ms. So the same two values edit as a text field or a number field depending on axis order. Picking the unit should not depend on order: take it from the first non-bare-zero value for every numeric type, as `dimension` already does. No shipped theme has a zero duration today: every `motion-*` value is in ms.
- evidence: read
- severity: low
- size: line
- cause: unit taken from read[0] for non-dimension types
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
