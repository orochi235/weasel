---
'@weasel-js/ui': minor
---

`HistoryList` takes `disabled` and `disabledReason`, so a history that cannot be jumped through now keeps its rows in view.

A scene refuses `jumpToHistoryIndex` while a journal is open. Pass `disabled={scene.history.activeJournal?.() != null}` with a reason, and the rows say why.

<!-- entry: api -->
