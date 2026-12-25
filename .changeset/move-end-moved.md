---
'@weasel-js/core': minor
---

A move behavior's `MoveEnd` names every node the move carries, through `moved`

`moved` maps each id the drag moves to a `MovedNode`: the dragged root it travels with, its pose at press, and its stored and world poses for a further world travel past the release. The editing move action fills it; an action without frames may leave it out.

<!-- entry: api -->
