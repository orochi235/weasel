---
"@weasel-js/icons-plugin": patch
---

The dev server serves the icon tables of dependencies that are not hoisted, as under pnpm, so icons from a package the app only depends on through another are no longer missing in dev.

<!-- entry: fix -->
