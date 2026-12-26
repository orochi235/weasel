---
'@weasel-js/registry': patch
'@weasel-js/prefs': patch
'@weasel-js/routing': patch
'@weasel-js/labkit': patch
---

A listener that writes to a prefs store, a tool option store, or a `reflectable` no longer leaves later listeners on the older value.

A change made while `createChangeBatch` announces is announced once that announcement returns.

<!-- entry: fix -->
