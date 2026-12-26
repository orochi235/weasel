---
"@weasel-js/menu": major
---

`menuNumberCanStep` reports a step for a blank number row whenever spinning it would land on a number

A blank row with `max: 0` and no minimum now answers true for a step up, as spinning it writes 0, so a renderer that enables its step controls from this predicate offers it.

<!-- entry: fix -->
