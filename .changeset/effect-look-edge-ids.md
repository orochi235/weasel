---
"@weasel-js/diagram": patch
---

Every edge an effect look draws has a scene id of its own, so two wires with the same ends, or a wire and an edge rack makes, are separate edges.

A wire without an id is drawn under `~wire:<index>`, its place in `pipeline.wires`, rather than an id built from its ends; rack's collapsed edges take `~through:` and `~skip:` ids. `editorScene`'s `wireOf` maps by those ids.

<!-- entry: fix data -->
