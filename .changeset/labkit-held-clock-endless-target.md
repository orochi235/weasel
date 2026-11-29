---
'@weasel-js/labkit': patch
---

A `<HeldClock>` at `Infinity` over a clock that is not seekable runs to the end of a run that ends, and throws a `RangeError` for an endless one, as a seek there does, rather than hanging the page.

<!-- entry: fix -->
