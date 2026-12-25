---
'@weasel-js/routing': major
'@weasel-js/core': major
'@weasel-js/devtools': major
---

`ToolsApi` reports `hotkeyStack`, every held tool as the dispatcher walks it, and `useToolReflection` keeps the whole stack rather than its newest hold

A standalone `ResolutionView` fed the reflection's `hotkeyStack` now ranks every held tool in the hotkey tier. Code that builds a `ToolsApi` by hand, such as a test double, adds the field:

```ts
const tools: ToolsApi = { ...rest, hotkeyEngaged: 'hand', hotkeyStack: ['select', 'hand'] };
```

<!-- entry: fix api breaking -->
