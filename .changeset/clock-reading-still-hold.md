---
'@weasel-js/clock': patch
---

A `Reading` that stands still (`rate` 0) ignores a `hold` it arrives with: `readingAt` answers its value and `holdEndOf` its `at`, rather than holding forever or answering `Infinity` or `NaN`.

<!-- entry: fix behavior -->
