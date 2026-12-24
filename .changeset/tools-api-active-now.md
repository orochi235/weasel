---
'@weasel-js/routing': major
'@weasel-js/core': major
---

`ToolsApi.activeNow()` answers the active tool as it is at the call

A `setActive` earlier in the same event shows there before the render that moves `active`. A `ToolsApi` you build by hand needs one:

```ts
const tools: ToolsApi = { ...rest, active, activeNow: () => store.get().active };
```

<!-- entry: breaking api -->
