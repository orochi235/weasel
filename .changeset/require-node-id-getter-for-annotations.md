---
"@weasel-js/core": major
---

`isAnnotationNode` requires its source getter to accept a node ID.

A getter that accepts `NodeId` or `string` still works. Adapt getters that require a different identifier before passing them to the predicate.

<!-- entry: breaking fix -->
