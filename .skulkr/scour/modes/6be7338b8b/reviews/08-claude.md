## Preset modes are deep-frozen but `ModeDefinition` types their fields as mutable, so in-place edits typecheck and then throw
- where: packages/modes/src/presets/default.ts:4 (frozen), packages/modes/src/modeDefinition.ts:58 (ModeDefinition.allows)
- scenario: an app that extends the normal mode with its own tag writes `NORMAL.allows.push('app:stamp')`, or retints with `PATH_EDIT.workspace!.tint = '#000'`. Both typecheck, since `allows` is `CapabilityTag[]` and `workspace`/`entry`/`exit` are plain mutable objects, and both throw `TypeError` at runtime (ES modules run in strict mode) because `frozen` froze every nested object. The type should say what the preset does: `readonly CapabilityTag[]` and readonly nested fields, so the compiler steers callers to the copy the preset's comment asks for.
- evidence: read
- severity: low
- fix: packages/modes/src/modeDefinition.ts
- size: line
- cause: deep freeze not reflected in types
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
