---
'@weasel-js/hud': minor
---

`hudButton` draws its icon, leading and trailing icons, and loading spinner, where it used to leave their slots blank.

Pass `icons` on its target, a `GlyphSource` such as an icon registry, to resolve the icon names; a name with no source or no glyph draws nothing.

<!-- entry: fix api visual -->
