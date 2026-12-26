---
'@weasel-js/audio': patch
---

A sound load started from inside a `fetchFn` call, or from the abort a `clear()` dispatches, sees the cache's settled state: the first shares the fetch already under way, and the second starts a fresh one instead of joining the canceled request.

<!-- entry: fix -->
