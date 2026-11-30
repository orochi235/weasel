---
'@weasel-js/react': minor
'@weasel-js/core': patch
---

`@weasel-js/react` exports `watchDevicePixelRatio`, so code that must not load `@weasel-js/core` can follow a change of display density.

`@weasel-js/core` re-exports the same function from its root and `@weasel-js/core/engine`, so imports from core keep working.

<!-- entry: api -->
