---
'@weasel-js/core': patch
---

Escape returns to the replacing tool set's own starting tool after one `ToolsApi` takeover replaces another, and to the first set's on switching back.

The default is the tool active when `useKeybindings` was first enabled for each api, told apart by its `activeNow`, which `useTools` keeps for the api's life.

<!-- entry: fix -->
