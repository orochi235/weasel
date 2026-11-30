---
'@weasel-js/theme': patch
---

`tokens.css` declares every token of a theme under `:where([data-wzl-theme='<name>'])`, so a subtree stamped `data-wzl-theme="weasel"` inside another theme set by `applyTheme` takes weasel's grays, fonts, radii, and swatches rather than the outer theme's. The block has no specificity, so a consumer's own token rules still win.

<!-- entry: fix visual -->
