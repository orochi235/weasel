# apps.draw.src.part1_3 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: document and drawing defaults, preferences, file commands and notices, startup, menus, and modality.

## Findings

1. **Export Selection can be enabled and then silently do nothing.** Its command checks only for a known format and a nonempty selection (`apps/draw/src/fileCommands.ts:105`). The export returns immediately when the selected nodes have no exportable area, before reaching the download or notification path (`apps/draw/src/exportPage.ts:53`). The region helper can return no bounds for nonempty selections, including selections whose nodes are all hidden or filtered from export (`packages/export/src/selectionRegion.ts:19`). The enabled command can therefore produce neither a file nor an explanation.
