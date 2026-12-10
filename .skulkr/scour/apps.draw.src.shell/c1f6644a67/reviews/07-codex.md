# apps.draw.src.part1_1 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: app and editor shell, status and command bars, Layers panel, paint swatches, loupe, and clipboard toolbar wiring.

## Findings

1. **A scene node can collide with the Layers panel's Background row.** The panel appends a synthetic row with the id `__background__` to the real scene rows and checks that same string to decide whether to show document properties (`apps/draw/src/LayersPanel.tsx:19`, `:91`). In a scene with a node of that id, selecting its Layers row takes the Background branch and clears the scene selection. Both rows share the same selection identifier.
