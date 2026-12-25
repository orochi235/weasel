---
'@weasel-js/ui': major
'@weasel-js/labkit': major
---

`inferTokenType` reads a shadow as the browser's `CSS.supports('box-shadow')` does, so a `calc()` length counts and a negative blur does not

Breaking for callers of `inferTokenType` (exported from ui's TokenPanel and from labkit): a shadow with a negative blur radius is no longer typed as a shadow, and one with a `calc()` length now is. Code that relied on the old answer for either reads the new one.

<!-- entry: breaking fix -->
