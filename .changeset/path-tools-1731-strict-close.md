---
"@weasel-js/path-tools": patch
---

Closing the open path through `createMachinePathEditHost` leaves a strict path-edit mode too, committing its edits, as it already left a soft one.

<!-- entry: fix -->
