---
'@weasel-js/routing': minor
---

A text editor can register with the canvas it edits for, so a recording or a replay can reach its text

`registerSurfaceTextEditor(editor)` registers one, `observeSurfaceText(surface, listener)` hears what each edit on a surface
holds and how it ends, and `surfaceTextEditor(surface)` finds the editor serving one. The text preset's editor and
`useSceneTextEdit` register themselves; an app with a text editor of its own registers it to have its text recorded.

<!-- entry: rank=4 api -->
