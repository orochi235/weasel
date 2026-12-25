---
'@weasel-js/quantity': minor
---

`qty(…).to` converts an untagged duration, instant, or byte count from the unit it counts in, so 90 seconds converts to 1.5 min rather than 90 ms.

A custom display kind that reads its tag's unit can say what an untagged value counts in with the new optional `DisplayKind.untaggedUnit`.

<!-- entry: fix api -->
