---
'@weasel-js/font': minor
---

`registerAvailableFonts()` enrolls the machine's installed fonts for canvas text, from a default list of the families macOS and Windows ship.

`installedFamiliesIn(families)` answers which of `families` are installed, by measuring text against the generic
families rather than trusting `document.fonts.check`. `registerAvailableFonts(candidates?)` enrolls those with
`registerCanvasFont`, `MACHINE_FONT_CANDIDATES` unless given others, and returns their names and a `dispose`.
`enableMachineFontOutlines()` and `disableMachineFontOutlines()` switch the enrolled families between distance
fields and their real outlines, read through `queryLocalFonts`.

<!-- entry: api new -->
