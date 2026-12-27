---
"@weasel-js/ui": patch
---

A paint field in a preferences form or a properties panel offers opacity only where its pref sets `alpha: true`, as a color field does.

The built-in fill, stroke, and text background prefs set it. Add `alpha: true` to a `paint` pref of your own to keep its opacity control.

<!-- entry: fix behavior -->
