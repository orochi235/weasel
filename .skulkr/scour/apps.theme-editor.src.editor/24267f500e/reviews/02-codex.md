# apps.theme-editor.src_2 single-pass review

Reviewed the six files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Preset persistence, swatch controls, theme loading and reload, and preference form wiring | 1 |

## THEMEEDITOR-SRC2-01 · P3 · Saving a preset can silently replace an existing one

`apps/theme-editor/src/PresetBar.tsx:37` removes any saved preset whose name matches the trimmed input and writes the current palette in its place. The button still says “Save,” and the name warning only covers built-in presets. Reusing a custom name by mistake loses the prior preset from both the visible list and the persisted list, with no replacement prompt or undo in this path.

Static review only. Stopped after one pass.
