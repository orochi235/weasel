---
'@weasel-js/hud': patch
---

A HUD widget's cut-off text, such as a window title or a button label, is measured again once its font face loads.

The HUD now watches the loaded faces and the installed shaper and bidi engine for every widget, beside the font, theme and direction, so a widget's `deps` need not list them.

<!-- entry: fix visual -->
