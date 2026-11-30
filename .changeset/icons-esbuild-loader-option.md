---
'@weasel-js/icons-plugin': patch
---

An esbuild build using the plugin parses each module with the loader its `loader` option gives that extension, such as `jsx` for `.js`, rather than one guessed from the extension.

<!-- entry: fix -->
