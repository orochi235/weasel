# apps.draw.src.part1_2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: workspace composition, responsive layout, app commands and constraint keys, theme mode, and document background and persistence.

## Findings

1. **The sidebars can squeeze the drawing canvas out of a narrow window.** Both sidebars have shrinking disabled, the left takes 72 px, and the right can take up to 600 px regardless of viewport width (`apps/draw/src/app.css:72`, `:94`). The middle stage can shrink to zero width (`:112`), and the workspace mounts the canvas only at positive measured dimensions (`apps/draw/src/Workspace.tsx:182`). A wide saved sidebar setting can therefore make the drawing surface disappear after the window is narrowed.
