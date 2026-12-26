---
'@weasel-js/routing': major
---

`ToolsApi.modeReturnTool()` says which tool leaving the open mode makes active again.

It is `undefined` where leaving leaves the active tool as it is, in normal mode among others. A mode remembers the
tool active as it is entered, so a host putting a mode back makes that tool active first. An object standing in for
a `ToolsApi` has to answer it too:

```ts
const tools: ToolsApi = { ...other, modeReturnTool: () => undefined };
```

<!-- entry: breaking api -->
