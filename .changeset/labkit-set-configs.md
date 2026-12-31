---
"@weasel-js/labkit": minor
---

`ControlPanel` and `createLabConfigSource` take `setConfigs`, so a reset of several settings is one undo step.

```tsx
<ControlPanel schema={schema} config={config} setConfig={write} setConfigs={(writes) => writeAll(writes)} />
```

`setConfigs` hears a list of `{ path, value }` (`ConfigPathWrite`) where a reset reaches settings no one path holds. A lab's own Settings panel uses it: resetting a group that shows a setting of the lab's `over` undoes in one step, and `onConfigChange` and `useTrialConfigChange` handlers run once. Resetting the whole panel now resets the `over` settings it shows; it used to store their values in the trial and leave them as they were. A `TrialChromeWrites` or chrome context without `setConfigs` writes each on its own, as before.

<!-- entry: api new fix -->
