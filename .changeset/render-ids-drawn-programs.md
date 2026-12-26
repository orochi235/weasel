---
"@weasel-js/renderer": minor
---

`renderIds` and `renderIdsAsync` take `drawnPrograms: true` to draw with the shader programs the last `render` drew with, rather than a source re-registered since.

```ts
renderer.renderIds(lastCommands, view, { rect, drawnPrograms: true });
```

<!-- entry: api -->
