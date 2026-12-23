---
"@weasel-js/diagram": minor
---

Diagram text locked through a theme's font size change takes the right size at the next theme applied after it is unlocked.

Each text node's `data` records the theme size it was last set against as `themeFontSize`. Text saved without one moves from the scene's current theme, as before. A host building text itself can pass `themeFontSize` to `edgeLabelSpec`, `stencilInsertOps`, `containerBuild`, and `OffPageTagLook`.

<!-- entry: fix data api -->
