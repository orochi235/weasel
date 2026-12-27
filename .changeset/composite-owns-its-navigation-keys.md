---
"@weasel-js/gestures": minor
"@weasel-js/routing": minor
"@weasel-js/core": minor
"@weasel-js/replay": patch
"@weasel-js/ui": patch
---

Canvas shortcuts leave the arrow keys, Home, and End to a focused tab list, menu bar, list box, radio group, tree, grid, or toolbar.

A menu bar keeps Escape too, and Space and Enter go to a summary or ARIA button around the focused element. An arrow held with a modifier is still the page's, and a canvas inside such a widget keeps its own keys. `focusedControlOwnsKey` and `activatesFocusedControl` take the element whose handler asks as a second argument, `within`: pass it from a handler on or inside one of these widgets, so the widget itself does not claim the key.

<!-- entry: fix api -->
