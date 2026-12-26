---
'@weasel-js/animator': patch
---

The compositor is refused a run whose element style names a main-thread property at any point of it, a `setTarget` or `setVelocity` redirect included.

With `compositor: 'auto'` such a run, or the rest of a redirected one, plays on the main thread; with `'require'` the call throws and leaves what was running as it was.

<!-- entry: fix -->
