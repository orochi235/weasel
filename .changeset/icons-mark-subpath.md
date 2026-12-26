---
"@weasel-js/icons": major
"@weasel-js/ui": patch
"@weasel-js/hud": patch
---

`markLayers` moves from `@weasel-js/icons` to `@weasel-js/icons/mark`, so loading the icon registry no longer loads `@weasel-js/stroke`.

Cutting a mark under the hull of its ink strokes the mark's outline, which needs stroke's geometry; through the package root that reached every engine host, since core's engine entry loads the registry. Import `markLayers` from `@weasel-js/icons/mark`. `ICON_FRAME`, `ICON_STROKE`, `ICON_SLOTS`, `layerMarkup`, and the `GlyphLayer`, `IconBox`, and `MarkLayers` types stay on the root. Breaking for anyone importing `markLayers` from the root.

<!-- entry: breaking api -->
