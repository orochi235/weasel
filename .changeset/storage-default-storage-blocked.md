---
'@weasel-js/storage': minor
---

`defaultStorage()` falls back to localStorage when IndexedDB has not opened within five seconds, rather than waiting forever.

`fallbackStorage` takes the wait as a fourth argument, `waitMs` (default 5000; `Infinity` waits as long as it takes).

<!-- entry: fix api -->
