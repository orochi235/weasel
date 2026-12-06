---
'@weasel-js/path-tools': patch
---

The Girth tool's anchor and width marks follow the scene, so an undo or another edit to the stroke shows at once, and the marks go when the stroke does.

`GirthFocus` gains an optional `id`, its stroke's node, and `GirthEnv` an optional `noteScene`, which `useGirthTool` uses to follow the scene.

<!-- entry: fix visual api -->
