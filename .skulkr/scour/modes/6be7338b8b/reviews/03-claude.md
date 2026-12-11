# Findings: area `modes`

## Shipped preset modes are deep-frozen but typed as mutable `ModeDefinition`, so an in-place edit compiles and throws at runtime
- where: packages/modes/src/presets/default.ts:4 (frozen), packages/modes/src/modeDefinition.ts:58 (ModeDefinition.allows)
- scenario: an app adds its own capability tag to the normal mode with `NORMAL.allows.push('app:stamp')`, or sets `PATH_EDIT.defaultTool = 'my-anchors'`. `frozen<T>` returns `T`, and `ModeDefinition.allows` is a mutable `CapabilityTag[]`, so this typechecks. At runtime the object is frozen, so in an ES module (strict mode) `push` throws `TypeError: Cannot add property 8, object is not extensible`. The comment on `frozen` says to copy rather than edit in place, but the type should enforce it: `frozen` should return a readonly type, or the presets should be typed `Readonly<ModeDefinition>` with `allows: readonly CapabilityTag[]`.
- severity: low
- fix: packages/modes/src/presets/default.ts, packages/modes/src/modeDefinition.ts
- size: function
- cause: freeze not reflected in the type
- confidence: sure

## Files read
packages/modes/src/capabilities.ts
packages/modes/src/decorations.ts
packages/modes/src/eligibility.ts
packages/modes/src/index.ts
packages/modes/src/modeDefinition.ts
packages/modes/src/pbt.fixture.ts
packages/modes/src/presets/default.ts
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts

<!-- done: 1 findings, files read: 9 -->
