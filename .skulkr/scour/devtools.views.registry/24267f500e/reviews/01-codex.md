# devtools.views_2 single-pass review

Reviewed the ten-file views partition at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Registry browsing, selection and detail, history display, and gesture explanations | 1 |

## DEVTOOLSVIEWS2-01 · P3 · Selecting another entry in the same collapsed category leaves it hidden

The registry browser promises to open a category when an entry is picked from outside the tree. Its open logic at `packages/devtools/src/views/RegistryBrowser.tsx:135` only compares category IDs. If the current category is collapsed and an external selection picks a different entry within it, the detail pane changes while the selected row remains hidden. The scroll effect then has no rendered selected row to reveal.

Static review only. Stopped after one pass.
