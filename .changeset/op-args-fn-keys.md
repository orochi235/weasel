---
"@weasel-js/core": minor
---

Insert and delete ops save the registry keys of their nodes' functions, as `fnKeys`.

An adapter reads them with `getFnKeys(ids)` and resolves them in `insertNode(node, index, fnKeys)`; one with neither works as it did.

<!-- entry: new api -->
