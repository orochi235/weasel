---
'@weasel-js/devtools': minor
---

A window devtools panel stays connected through another protocol's `yo`, and one replaced by a newer panel is told so.

A `yo` naming the live session again is the same panel, and is not told it was replaced. The close `connect` returns takes an optional reason, sent to a panel already greeted.

<!-- entry: fix api -->
