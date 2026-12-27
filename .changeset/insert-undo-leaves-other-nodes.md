---
"@weasel-js/core": patch
---

Undoing an insert op removes only the nodes it added: a node that was already there, such as a dependent of the inserted one, keeps its place, selection, and lock, and undo is refused where it would strand a child.

<!-- entry: fix -->
