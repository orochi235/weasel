---
'@weasel-js/theme': major
---

`parseTokenValue` keeps a whole `{token}` reference as the alias string for every type, so a reference typed into a `fontFamily` token stays a reference.

Code that took the one-item list it used to answer for a list type reads the string instead:

```ts
parseTokenValue('fontFamily', '{font-mono}'); // was ['{font-mono}'], now '{font-mono}'
```

<!-- entry: breaking fix -->
