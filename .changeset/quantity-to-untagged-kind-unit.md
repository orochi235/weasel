---
'@weasel-js/quantity': major
---

`qty(…).to` converts an untagged duration, instant, or byte count from the unit it counts in: 90 seconds is 1.5 min, not 90 ms.

A custom display kind that reads its tag's unit can say what an untagged value counts in with the new optional `DisplayKind.untaggedUnit`.

<!-- entry: fix api -->
