---
"@weasel-js/icons-plugin": patch
---

An `icon()` call takes its namespace from the `icons.gen` module the bundler loads, when both a `.js` and a `.ts` one sit beside the importer.

<!-- entry: fix -->
