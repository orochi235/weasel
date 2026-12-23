---
'@weasel-js/routing': major
---

A `Rule` node is one form: a selector, or exactly one of `all`, `any`, `not`, and `when`

A node mixing them no longer type-checks; its extra keys were never read. Put both parts in an `all`:

```ts
// before: `focused` was ignored
const rule: Rule = { focused: true, all: [{ mode: 'normal' }] };
// after
const rule: Rule = { all: [{ focused: true }, { mode: 'normal' }] };
```

<!-- entry: breaking fix -->
