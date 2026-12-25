---
'@weasel-js/core': major
---

An inspector's debug flags on a `SceneCanvas` lie over the URL's `?debug=` as it is after a client-side navigation

Breaking for callers of `useDebugOverride`: its result is now typed `{ debug: D | DebugFlags | false | undefined, setOverride }`, what it really returns, rather than the type it was given. Code that assigned `debug` to the canvas's own narrower config type widens it or checks it first.

<!-- entry: breaking fix -->
