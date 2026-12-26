---
'@weasel-js/labkit': major
---

Opening, suspending or canceling a scene journal in a trial no longer drops an undone annotation from redo; only a real edit does.

`TrialHistorySource` takes an optional `stack()`, naming the stack its tops answer from now, for a history whose steps move between stacks; the trial compares each stack's tops only with how that stack last stood. `TrialSceneCanvas`'s history answers with the open journal or the scene's history.

<!-- entry: fix api -->
