---
"@weasel-js/routing": minor
---

`deepElementAt(inTree, x, y)` answers the topmost element at a client point, inside whatever open shadow roots it sits in

It hit-tests in the tree `inTree` belongs to, then in each shadow root the hit hosts, where `document.elementFromPoint` stops at the host. Pair it with `containsComposed` to ask whether that element is inside another.

<!-- entry: api new -->
