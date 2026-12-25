---
'@weasel-js/core': patch
---

`registry.trigger('tool.activate', { toolId })` activates a tool even when no tool in the registry declares a keybinding.

<!-- entry: fix -->
