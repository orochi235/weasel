---
'@weasel-js/theme': minor
---

A nested `ThemeProvider` reports the tokens its theme leaves out as its wrapper inherits them, so canvas readers agree with the DOM.

`themeContextValue` takes that outer record as an optional fifth argument, for a host publishing the context without a wrapper element.

<!-- entry: fix api -->
