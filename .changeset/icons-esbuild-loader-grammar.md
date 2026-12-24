---
"@weasel-js/icons-plugin": patch
---

Under esbuild, `icon()` calls are rewritten in a module whose extension the build's `loader` option maps to JSX or TypeScript.

<!-- entry: fix -->
