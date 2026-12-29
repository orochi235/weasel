---
"@weasel-js/core": major
"@weasel-js/text-tools": minor
---

Text stroke controls reflect glyph rendering and keep the dash style when the stroke width changes.

Replace `shapePropertiesSchema(extras)` with `shapePropertiesEntry(name, extras, settle)` to build a custom kind’s properties with stroke settlement included. Set `stroke: 'glyph'` to omit trim and marker controls.

<!-- entry: rank=3 fix api breaking -->
