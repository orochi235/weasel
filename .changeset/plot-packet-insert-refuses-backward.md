---
"@weasel-js/plot": major
---

`insertPacketField` throws on a field whose start or end is not a whole bit, or whose end comes before its start, rather than storing a field the chart never draws.

Code that inserted such a field must pass a whole, forward range: `{ start: 16, end: 23, label }`.

<!-- entry: breaking fix -->
