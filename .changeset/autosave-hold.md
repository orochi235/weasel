---
'@weasel-js/editor': minor
---

`useAutosave` and `useSessionPersistence` return a handle whose `hold()` keeps saves off until it is released

A save pending at the hold is written first. While any hold stands nothing is written, after a change, on unmount, or when the page goes away, and the last release schedules a save. Hold it while the document shows something that is not to be kept, such as a replay:

```ts
const autosave = useSessionPersistence(scene, opts);
const release = autosave.hold();
// … show the replay …
release();
```

<!-- entry: new api -->
