# apps.theme-editor.src_3 single-pass review

Reviewed the nine files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Draft persistence, history, token controls, and preview | 1 |

## THEMEEDITOR-SRC3-01 · P3 · Invalid theme drafts can lose edits without the persistence warning

At `apps/theme-editor/src/ThemeWorkbench.tsx:163`, the editor skips draft persistence when derivation fails. The persistence warning is driven by a failed storage write, so an invalid edit after a successful write leaves that warning off. The derivation message at line 333 explains why the preview is stale but gives no indication that reopening the editor will restore an earlier draft. A user can thus lose edits made while the draft was invalid.

Static review only. Stopped after one pass.
