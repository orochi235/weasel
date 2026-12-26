---
'@weasel-js/theme': major
---

A theme prefs store pins any value typed for an override hook whose reads fall back differently, `none` and its listed fallback included, and pins a hook's fallback where the base theme pins something else

`themePrefsSchema` shows a hook marked `varies` (`button-icon-size`, the bevels, `params-label-tracking`, …) as it shows a `noPinDefault` one: empty, with no default, and an empty value is no pin. A numeric one stays a number in its unit, with `default: undefined`, so code reading `leaf.default` or a store's value for one gets `undefined` where it got the listed fallback:

```ts
prefLeaves(themePrefsSchema()).get('button.button-icon-size')!.default; // before: 14; after: undefined
```

A hook with one fallback held at it is still no pin, compared as the leaf holds it (a color as hex), but only where the base theme also leaves the hook at it. In a split, an option whose own member is unset no longer takes the shared member.

<!-- entry: breaking fix -->
