---
'@weasel-js/ui-canvas': major
---

`isCharacterChrome` claims only the bar and the popovers it or its `children` opened, so clicking an unrelated menu or dialog ends a text edit.

A host that kept the edit open through another overlay adds its own condition:

```ts
useTextEdit({ isEditorChrome: (el) => isCharacterChrome(el) || el.closest('.my-panel') !== null });
```

<!-- entry: breaking fix -->
