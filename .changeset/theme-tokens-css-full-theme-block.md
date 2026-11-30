---
'@weasel-js/theme': patch
---

A `data-wzl-theme="weasel"` subtree inside another applied theme takes weasel's grays, fonts, radii, and swatches. `tokens.css` declares every token of a theme under `:where([data-wzl-theme='<name>'])`, with no specificity, so a consumer's own token rules still win.

<!-- entry: fix visual -->
