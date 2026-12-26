---
'@weasel-js/labkit': major
---

An auto resolver's config is typed `AutoResolverConfig`, so calling an `Object` method on it, which throws at runtime, is a compile error.

The config has no prototype, so a setting named like an `Object` member reads as absent. Breaking for a resolver that calls one:

```ts
// before: compiled, and threw while auto
f.number(10).auto((c) => (c.hasOwnProperty('width') ? 20 : 10));
// after
f.number(10).auto((c) => (Object.hasOwn(c, 'width') ? 20 : 10));
```

A resolver whose parameter is typed `Record<string, unknown>` is still accepted. `NodeOptions.autoResolve` takes the same type.

<!-- entry: breaking api fix -->
