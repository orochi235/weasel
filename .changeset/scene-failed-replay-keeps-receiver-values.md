---
"@weasel-js/core": major
---

A `Scene.replay`, undo, or redo that fails leaves every node, layer, and document value as this scene held it, even where the replayed ops' payloads say otherwise.

<!-- entry: fix -->
