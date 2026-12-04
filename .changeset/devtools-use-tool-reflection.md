---
'@weasel-js/devtools': minor
---

devtools exports `useToolReflection`, which reads a canvas's live tools, routes and binding conflicts from `<SceneCanvas onToolsCreated>`.

```tsx
const reflection = useToolReflection({ actions, bindingOverrides });
<SceneCanvas onToolsCreated={reflection.onToolsCreated} … />
```

<!-- entry: new api -->
