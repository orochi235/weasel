---
"@weasel-js/gestures": major
"@weasel-js/routing": patch
---

Breaking: `PasteSpec.mods` no longer accepts a required modifier, since a browser's paste event reports none and such a binding never ran.

Each modifier is `'optional'` or `false`, and `ANY_MODS`, whose type is now exact, still fits. Drop the requirement, or bind the chord as a key:

```ts
// before: compiled, and never fired
{ kind: 'paste', mods: { shift: true } }
// after: any paste, whatever is held
{ kind: 'paste', mods: ANY_MODS }
```

`routeToSpec` throws on a `paste` route that requires a modifier, as `[*:*] paste +shift` does.

<!-- entry: breaking fix -->
