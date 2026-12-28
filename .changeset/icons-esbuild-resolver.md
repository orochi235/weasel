---
"@weasel-js/icons-plugin": patch
---

Under esbuild, an `icon()` call takes its namespace from the `icons.gen` file esbuild itself resolves.

Aliases, tsconfig paths, `resolveExtensions`, and other plugins' resolutions all count.

<!-- entry: fix -->
