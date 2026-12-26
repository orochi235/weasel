---
'@weasel-js/svg': major
---

A style sheet string that a newline cuts off ends there, so an imported SVG drops its one declaration and reads the rules after it

`cssTokens` and `tokenAt` give such a string the new kind `bad-string`, which ends before the newline. Code that handles every `CssTokenKind` adds a case for it:

```ts
case 'string':
case 'bad-string':
```

<!-- entry: breaking api fix -->
