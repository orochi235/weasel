---
"@weasel-js/hud": minor
---

Tab goes on from where a HUD widget was when it is hidden while focused, rather than starting from the first widget.

Shift+Tab goes back from there. `hud.moveFocus` takes `from`, the widget to step from in place of the focused one, for a host that wires keys itself:

```ts
hud.moveFocus('next', { from: hiddenWidget });
```

<!-- entry: fix api -->
