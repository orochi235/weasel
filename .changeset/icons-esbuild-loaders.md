---
"@weasel-js/icons-plugin": patch
---

Under esbuild, `icon()` calls are rewritten in exactly the files the build's `loader` option reads as code.

An extension of your own such as `.component` counts, extensions match case and all, and a `.raw.ts` loaded as text is left as written.

<!-- entry: fix -->
