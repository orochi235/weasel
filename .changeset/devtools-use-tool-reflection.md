---
'@weasel-js/devtools': minor
---

devtools exports `useToolReflection`, which reads a canvas's live tools, routes and binding conflicts from `<SceneCanvas onToolsCreated>`.

```tsx
const reflection = useToolReflection({ actions, bindingOverrides });
<SceneCanvas onToolsCreated={reflection.onToolsCreated} … />
```

`slottedTools(api)` lists every tool a `ToolsApi` mounts with its slot, and `toolSetSignature(api)` serializes what the set declares, for a page that watches the tool set without the hook.

<!-- entry: new api -->
