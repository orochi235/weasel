---
'@weasel-js/clock': minor
---

`seekInPass(clock, ms)` moves a clock to a shown time within the pass it stands in, the inverse of `shownInPass`.

It clamps to that pass, stands the pass's end as its end, and reads NaN as the pass's start.

<!-- entry: api -->
