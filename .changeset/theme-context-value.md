---
'@weasel-js/theme': minor
---

`themeContextValue` builds the record a `ThemeProvider` publishes, for a host that publishes it without a wrapper element.

A host that applies the theme to an element of its own passes the record to `ThemeContext.Provider`; memoize it, since a new record re-renders every reader.

<!-- entry: api -->
