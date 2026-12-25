---
'@weasel-js/theme': minor
---

`derive` throws a `ThemeReferenceError` on a dangling reference or a cycle, naming the owner and missing target, or the cycle's members.

The error is still an `Error` with the same message. Its `kind` is `'dangling'` or `'cycle'`, its `scope` `'token'` or `'semantic'`, its `members` the names at fault (a cycle's members only, not names that lead into it), and its `target` the name a dangling reference reaches for. Import it from `@weasel-js/theme/engine`.

<!-- entry: api -->
