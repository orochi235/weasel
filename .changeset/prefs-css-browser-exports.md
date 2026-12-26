---
'@weasel-js/prefs': patch
---

`weaselPrefsCss` writes the defaults the app runs with when a schema imports a package that has a `browser` export.

A schema's dependencies now load their `browser` export. One that needs a browser as it loads, such as by reading `window` at its top level, fails the build with an error naming the schema and the module.

<!-- entry: fix -->
