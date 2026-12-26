---
'@weasel-js/theme': minor
---

A nested `ThemeProvider` whose theme leaves tokens out reports them in `resolved` as its wrapper inherits them from the provider around it, so canvas readers agree with the DOM.

`themeContextValue` takes that outer record as an optional fifth argument, for a host publishing the context without a wrapper element.

<!-- entry: fix api -->
