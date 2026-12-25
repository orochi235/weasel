---
"@weasel-js/core": minor
"@weasel-js/editing": patch
---

A connector grouped with one of its ends goes into the page run when its group moves to another page and its other end stays behind, landing where the move carried it.

`rehomedFollowers` now also answers followers under the nodes that land, and the new `landedRootOf(scene, landed, id)` says which landing carries one. `followerMoves` and `followerOpsFor` take an optional `carried(id, root)` giving the world place an edit carries such a follower to, and a move behavior's `followerOps` takes an optional `carriedBy` map of each landed node's translation.

<!-- entry: fix api -->
