---
'@weasel-js/editing': minor
---

Editing has active fill and stroke paints, with color keys to reset (D), swap (X), swap focus (Shift+X), and toggle none (/).

`createActivePaints({ values })` keeps the fill and stroke as the shared `fill` and `stroke` tool options, so every shape tool draws with them, and holds which of the two has focus. `<ActivePaintsProvider>` and `useActivePaints()` share them in React. `createActivePaintsContribution(read, paint)` puts the `color.reset`, `color.swap`, `color.swapFocus`, `color.toggleNone`, and `color.focus` actions on a canvas, with the `activePaints` and `paintSelection` deps they read. `usePaintSelection(scene)` paints the selection through `setFill` and `setStroke` as one undo entry.

```tsx
<ActivePaintsProvider values={toolOptionValues} initialFill={{ kind: 'solid', color: '#7ab8d4' }}>
  <Editor />
</ActivePaintsProvider>
```

<!-- entry: rank=5 new api -->
