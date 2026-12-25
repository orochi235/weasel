---
'@weasel-js/svg': minor
---

`@weasel-js/svg` exports its CSS tokenizer: `tokenAt`, `cssTokens`, `isDelim`, `closerOf` and `closeOf`, with the `CssToken` type.

Code that reads selectors or values can find a `&`, a `var(` or a comma by token, so text inside a string, an escape or a comment is never taken for one.

<!-- entry: api -->
