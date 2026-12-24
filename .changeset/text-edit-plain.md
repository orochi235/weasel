---
"@weasel-js/text-dom": minor
"@weasel-js/text-tools": minor
---

A text edit can decline styling on a node whose text is a plain string, with `isPlain`.

```ts
useSceneTextEdit(scene, container, { isPlain: (data) => isGeneratedLabel(data) });
```

Shortcuts and styling controls do nothing there, a paste lands as its text, and the commit writes `text` alone. `useTextEdit` takes the same option by node id.

<!-- entry: new api -->
