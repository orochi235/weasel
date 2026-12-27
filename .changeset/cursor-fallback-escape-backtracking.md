---
"@weasel-js/cursor": patch
---

A cursor fallback holding a malformed `url(…)` or an unterminated string is refused at once, however many CSS escapes it repeats.

<!-- entry: fix perf -->
