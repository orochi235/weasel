# apps.theme-editor.src_6 single-pass review

Reviewed the twelve files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Theme export, token inspection and editing, and undo state | 1 |

## THEMEEDITOR-SRC6-01 · P3 · The theme inspector lists inactive fallback tokens as reads

At `apps/theme-editor/src/theme/inspect.ts:97`, the scanner collects every variable reference in a winning declaration, including references inside unused fallback arguments. The traversal at line 184 does the same for custom properties referenced by that declaration. For example, ActionButton widths use the field height when it is available and the toolbar height only as a fallback. The inspector can report both in that case, leading users to edit a token that has no effect on the inspected control.

Static review only. Stopped after one pass.
