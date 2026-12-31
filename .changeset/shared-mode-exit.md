---
"@weasel-js/core": patch
"@weasel-js/routing": minor
---

Mode exit shortcuts return to the active mode’s default tool across canvases sharing the active tool and mode registry. `ToolsApi.modeDefaultTool()` exposes the shared default.

<!-- entry: rank=10 fix api -->
