# apps.draw.src.part2_3 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: recording, registry controls, SVG and session handling, sidebar panels, and editor hooks.

## Findings

1. **Changing paper size can unexpectedly rotate a landscape page.** Draw's document settings call `paperSize(size)` without the shown page's orientation before resizing it (`apps/draw/src/useDocumentState.ts:27`). The shared helper defaults to portrait (`packages/editor/src/paper.ts:72`). For a landscape page, including one opened from a drawing with saved page dimensions, selecting a new paper size switches the page to portrait and fits the view to those dimensions.
