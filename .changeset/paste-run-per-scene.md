---
"@weasel-js/editing": minor
"@weasel-js/core": minor
---

Paste and Cmd+V step on from each other's pastes of one copy, through any canvas over the same scene.

The run of pastes is held per document rather than per adapter: `InsertAdapter` gains an optional `pasteRunOwner`,
the object adapters share a run under, and `sceneToAdapter` answers its scene. An adapter of your own that leaves
it out keeps a run of its own. The copy is named by its nodes' wire JSON on both paths, so a copy carried in an SVG
counts as the same copy, and a new copy through `useClipboardOps` starts the run over.

<!-- entry: fix api -->
