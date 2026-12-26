---
"@weasel-js/guides": minor
---

`slots` takes a `capacity`, the most children a container holds, and keeps the order of one already holding more.

Cap a container with `slots({ arrangement: rowSlots(), capacity: 4 })` rather than an arrangement that returns fewer
slots: an arrangement truncated that way reads every child past the cap as in its last slot, so a file saved with more
children than the cap lost their order when one left.

<!-- entry: api fix -->
