---
"@weasel-js/forge": minor
---

A workshop page keeps a component graph pushed after an edit even when its first `deps.js` load lands later, rather than going back to the older graph.

`FollowedEdits` gains `dependencies(initial)`, which the shell entry now hands the imported graph to; it applies the graph only when no push has arrived first.

<!-- entry: fix api -->
