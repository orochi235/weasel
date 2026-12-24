---
"@weasel-js/ui": minor
---

`TokenPanel` takes `shown`, the names of the tokens to draw, so a filtered panel still resets and refits a group's hidden steps.

Pass every token in `tokens` and the filter's matches in `shown`, rather than a filtered `tokens`:

```tsx
<TokenPanel tokens={tokens} shown={new Set(matches.map((token) => token.name))} onChange={edit} />
```

<!-- entry: api new -->
