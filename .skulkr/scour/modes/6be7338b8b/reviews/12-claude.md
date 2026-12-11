## The shipped preset modes are deep-frozen but typed as mutable, so in-place edits compile and then throw
- where: packages/modes/src/presets/default.ts:10 (NORMAL, and PATH_EDIT, FREE_TRANSFORM, TEXT_EDIT, CROP via `frozen`)
- scenario: an app adds its own tag to the default mode with `NORMAL.allows.push('app:stamp')`, or sets `PATH_EDIT.defaultTool = 'myAnchors'`. `ModeDefinition.allows` is `CapabilityTag[]` and every field is writable, so this typechecks. At runtime `frozen()` has frozen the object and its arrays, and ES modules run in strict mode, so it throws `TypeError: Cannot add property 8, object is not extensible`. The constraint is written only in a comment on a private helper ("changed by copying it, never in place"), which a consumer never sees. The type should say what the value allows: `Readonly`/`readonly CapabilityTag[]` on the exported constants, or `allows` typed `readonly CapabilityTag[]` on `ModeDefinition`. `allowedCapabilitiesOf` and `capabilitiesAllowed` already only read it.
- evidence: read
- severity: low
- fix: packages/modes/src/presets/default.ts, packages/modes/src/modeDefinition.ts
- size: line
- cause: runtime freeze not reflected in the type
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
