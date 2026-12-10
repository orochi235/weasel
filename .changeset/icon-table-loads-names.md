---
'@weasel-js/core': patch
'@weasel-js/diagram': patch
'@weasel-js/editing': patch
'@weasel-js/kernel3d': patch
'@weasel-js/paint-kinds': patch
'@weasel-js/path-tools': patch
'@weasel-js/replay': patch
'@weasel-js/rig': patch
'@weasel-js/ui': patch
---

Importing a package's glyph table alone, such as `@weasel-js/ui/icons`, also makes its qualified icon names, such as `'ui:close'`, known to TypeScript.

<!-- entry: fix -->
