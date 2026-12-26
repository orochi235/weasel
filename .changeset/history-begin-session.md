---
'@weasel-js/history': major
'@weasel-js/core': major
'@weasel-js/devtools': major
---

`History.beginSession()` records the edits from one moment so that `discard()` takes them all back at once

The history logs each op that changed something as it runs, before any listener hears of it. `discard()` takes the session's edits back all or none, removes the entries it pushed without passing them through redo or a branch, and puts back the entries it held at the start whole. Listeners hear one new `'discard'` step once that is done, with `applied` holding every op it applied. `scene.history` replays and notifies a discard as it does an undo.

`History` gains `beginSession` as a required member, and `HistoryStep['kind']` gains `'discard'`. An object built by hand to stand for a `History` needs the method, and a `switch` over step kinds needs the case:

```ts
const session = history.beginSession();
// … edits, undos, redos, journals …
session.discard(); // or session.end() to keep them
```

<!-- entry: rank=5 breaking api new -->
