# apps.theme-editor.src_4 single-pass review

Reviewed the five files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Scale and semantic controls, branch editing, application mount, and palette constraints | 1 |

## THEMEEDITOR-SRC4-01 · P3 · Toggling semantic variation off and back on can discard branches and change the axis

At `apps/theme-editor/src/layers/SemanticDrawer.tsx:181`, switching variation off replaces the whole rule with the displayed branch. Switching it on builds new branches from that one value and always uses the mode axis. Distinct branch values therefore disappear from the draft, and a rule that originally varied on a different axis comes back with a different axis. The toggle offers no indication of those consequences.

Static review only. Stopped after one pass.
