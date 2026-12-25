---
"@weasel-js/core": minor
"@weasel-js/editing": minor
---

A press in a secondary view leaves an entered group by the group's box as that view draws it.

`CanvasPickers.boundsOf(id, viewId?)` and `LeaveGroupOptions.boxOf(id, viewId?)` take the view a press was routed to; without one they answer for the surface as before.

<!-- entry: fix api -->
