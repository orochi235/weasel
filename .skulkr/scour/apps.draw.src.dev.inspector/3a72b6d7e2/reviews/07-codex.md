# apps.draw.src.dev_1 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: development shell, assets page, registry inspector and detail views, toolkit builder, source links, and associated styles.

## Findings

1. **Toolkit links can supply duplicate presets that the controls cannot represent.** The URL parser keeps repeated valid tool preset names (`apps/draw/src/dev/ToolkitBuilder.tsx:39`). The switches render each known preset only once, while the canvas receives the parsed list through `namedFeatures`, which preserves repeated entries (`:34`, `:91`, and `packages/editing/src/namedPresets.ts:81`). A shared link can therefore configure a different preset list from the one the switches show. The next switch edit rebuilds the list without duplicates.
