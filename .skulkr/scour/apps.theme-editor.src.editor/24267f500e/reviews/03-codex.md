## A replacement API leaves the workbench using the previous API's save base
- where: apps/theme-editor/src/ThemeEditor.tsx:120 (ThemeEditor)
- scenario: Render with one API, then pass a second API listing the same theme name with a different file revision → the workbench key stays the same and its draft, saved baseline and base hash stay initialized from the first API. Save now goes to the second API using the first API's base instead of opening the second API's version.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: workbench identity omits the API source
- confidence: sure

## Theme preferences squeezes out the form on phone-width screens
- where: apps/theme-editor/src/ThemePrefs.module.css:3 (.layout)
- scenario: Open Theme prefs at a 320px viewport with the default 16px root font → the preview reserves at least 288px and the horizontal padding and gap leave essentially no room for the preferences form. The form and preview need usable widths at the same viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed preview minimum with no narrow layout
- confidence: sure

## Copied built-in entries still behave like deletable user presets
- where: apps/theme-editor/src/PresetBar.tsx:72 (PresetBar)
- scenario: Save a preset, use “Copy as a built-in entry,” and paste the resulting literal into BUILTIN_PRESETS → the literal omits builtin: true, so the shipped preset gets a Delete button that cannot remove it from the built-in list.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/presets.ts
- size: line
- cause: source export omits the built-in flag
- confidence: sure

## A named swatch and its displayed hex can occupy two pin slots
- where: apps/theme-editor/src/SwatchPanel.tsx:125 (SwatchPanel)
- scenario: Pin the named yellow swatch, then enter the hex shown in its readout and press Pin → the same displayed color consumes a second slot. The named anchor has no explicit chroma and exact hue/lightness, while the hex creates an anchor with explicit chroma and quantized coordinates. The Pin button should recognize the already pinned displayed color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pin deduplication compares source coordinates instead of the displayed color
- confidence: sure

## Following a token reference can silently fail under a filter
- where: apps/theme-editor/src/ThemePrefs.tsx:61 (ThemePrefs)
- scenario: Filter the form to an alias row while excluding its referenced token, then click the reference → the callback updates selection, but PrefsForm looks for the target in the filtered tree and cannot open or scroll to it. The reference action should reveal its target.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx
- size: design
- cause: reference navigation only updates selection
- confidence: sure

## Files read

apps/theme-editor/src/PresetBar.tsx
apps/theme-editor/src/SwatchPanel.tsx
apps/theme-editor/src/ThemeEditor.module.css
apps/theme-editor/src/ThemeEditor.tsx
apps/theme-editor/src/ThemePrefs.module.css
apps/theme-editor/src/ThemePrefs.tsx

<!-- done: 5 findings, files read: 6 -->
