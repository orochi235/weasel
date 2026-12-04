---
'@weasel-js/ui': minor
---

A Prefs rail page keeps its rows mounted, with their focus and what is half-typed in them, while a condition hides or shows a group between them.

`PrefsPane` takes `schemaGroup`, its group before the form's conditions apply, and cuts its rows where that does; `RailLayout` passes it from the new `WalkCtx.unconditioned`.

<!-- entry: fix api -->
