---
'@weasel-js/icons-plugin': patch
---

An esbuild build using the plugin keeps the loader it gives an imported asset, such as `file` for a `.png`, rather than failing to parse the asset as JavaScript.

<!-- entry: fix -->
