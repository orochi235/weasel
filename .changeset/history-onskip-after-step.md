---
'@weasel-js/history': major
---

`onSkip` from a best-effort `History.restore` is called once the step that met the skip has finished and been heard, so the callback can clear, step or push

Before, it was called from inside the step as each op was reached, and a `clear()` it made was undone when the step went on to move its entry. Calls now come after the step's listeners, in the order the skips were met, for an undo, redo, goto, journal cancel or session discard alike, a step that threw included. A callback that read the history expecting the step half done sees it finished:

```ts
history.restore(saved, { recovery: 'best-effort', onSkip: () => history.clear() }); // the clear now sticks
```

A throw from the callback is logged rather than thrown out of the step.

<!-- entry: breaking behavior fix -->
