## `override` registers a ref that `add` would refuse, so an unqualified override is listed but cannot be read back
- where: packages/icons/src/registry.ts:123 (createIconRegistry → override)
- scenario: `registry.override('triangle' as IconRef, glyph)` (or any ref from JS/JSON that skipped `toIconRef`, e.g. `'ui: x'`) → the glyph is pushed under the key `triangle`, appears in `entries()` and so in an icon picker, and a value saved from that pick fails `toIconRef`/`toIconSpec` on load and reads as none. `add` refuses exactly this case ("A ref a saved value cannot read back would be listed and picked, then lost on load") with a TypeError; `override` only checks the glyph. Two answers to one question: whether an unqualified key may enter the registry.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: ref validation only on the table path
- confidence: sure

## Files read
packages/icons/src/icons.gen.ts
packages/icons/src/icons.table.ts
packages/icons/src/index.ts
packages/icons/src/mark.ts
packages/icons/src/names.ts
packages/icons/src/pbt.fixture.ts
packages/icons/src/react.ts
packages/icons/src/react/IconRegistryProvider.tsx
packages/icons/src/react/useIconGlyph.ts
packages/icons/src/react/useIconVariant.ts
packages/icons/src/registry.ts
packages/icons/src/shapes.ts
packages/icons/src/spec.ts
packages/icons/src/table.ts
packages/icons/src/variants.ts

<!-- done: 1 findings, files read: 15 -->
