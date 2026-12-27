---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

A dragged node a move behavior poses through `poses` is read there by the behaviors after it and by the default commit.

`ctx.current` holds that pose, a later behavior's `transform` moves it along with the rest of the drag, and a drag no behavior claims leaves the node where it was shown. Until now the pose was a preview only: the release put the node where the translation did.

<!-- entry: behavior -->
