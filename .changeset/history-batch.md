---
"@weasel-js/history": major
"@weasel-js/core": major
"@weasel-js/labkit": patch
---

`History.batch(label, write, { coalesceKey? })` lands every edit made inside `write` in one undo entry.

```ts
history.batch('Set width', () => {
  history.apply(setWidth(12));
  relayout();
}, { coalesceKey: 'width' });
```

Every `apply`, `applyOps`, and `recordEntry` on that history joins the entry, and listeners hear one step. Under a `coalesceKey` it folds into the entry on top, as `recordEntry` does. A throw takes the batch's edits back and records nothing; a batch inside another joins it; stepping or changing the stacks inside one throws, and so does opening one while a journal is active. `scene.history.batch` is `scene.batch`. `History` gains `batch` as a required member, so an object built by hand to stand for one needs the method.

In labkit, a source from `trialHistoryOf` groups through it, so a setting and what a `useTrialConfigChange` handler writes undo together, and a slider's drag is one step.

<!-- entry: breaking api new fix -->
