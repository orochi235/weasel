---
'@weasel-js/routing': minor
'@weasel-js/devtools': patch
---

`resolveAll` reports `cannot-run` for an action whose invoker does not run on the input, rather than `shadowed`

The verdict's `reason` is `'wrong-stage'` for a carry stage the action's timing does not run at, such as an immediate action while the carry is still moving, or `'misbound'` for an ongoing action on a hover. A `switch` over `verdict.kind` needs a case for it. In a dispatch record, the walk step of the first is `wrong-stage` rather than `empty-handle`.

<!-- entry: fix api -->
