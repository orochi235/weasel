---
'@weasel-js/editing': minor
---

The Pathfinder takes text as an operand with no adapter of the app's own: `presets.booleans` reads any leaf whose painter gives an outline.

The adapter it publishes is now `createSceneBooleansAdapter(reads)`, exported with `createScenePiece`, which mints a path node standing in for a source leaf, and `useSceneLeafReads`, which builds the reads from a canvas's scene, operands, and applier. An app that published its own `booleansAdapter` only to add `getOutline` can drop it.

<!-- entry: rank=5 new api -->
