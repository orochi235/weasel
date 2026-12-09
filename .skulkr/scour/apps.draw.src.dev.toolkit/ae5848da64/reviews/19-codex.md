# apps.draw.src.dev_2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: Draw development routes and asset inventory, registry entry collection and probing, and source and schema lookup types.

## Findings

1. **The registry probe can retain obsolete callback details after a tool changes.** The probe refreshes its tool reference on each callback, but recomputes the tool rows only when the serialized tool signature or its action dependencies change (`apps/draw/src/dev/registryProbe.tsx:61`, `:74`, `:117`). Those rows include callback source locations and activation capabilities. The signature omits the activation hooks and drops function values (`packages/devtools/src/toolkit/useToolReflection.ts:50`). If a replacement tool changes only those callbacks and the action dependencies stay stable, the inspector can keep displaying the previous capabilities and links.
