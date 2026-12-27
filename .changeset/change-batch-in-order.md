---
'@weasel-js/registry': minor
'@weasel-js/prefs': patch
'@weasel-js/routing': patch
'@weasel-js/labkit': patch
---

A listener that writes to a prefs store or a tool option store no longer leaves later listeners on the older value.

A change made while `createChangeBatch` announces is announced once that announcement returns. Its new `nested` option announces it at once, as `createReflectable` does.

<!-- entry: fix -->
