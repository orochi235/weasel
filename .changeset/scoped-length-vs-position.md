---
"@weasel-js/quantity": minor
"@weasel-js/core": minor
"@weasel-js/prefs-kernel": minor
"@weasel-js/prefs": major
"@weasel-js/ui-canvas": patch
---

A width under a unit scope with an offset is scaled and not shifted, and a preference says whether it is a length or a position.

`measure: 'length'` now takes a scope's scale alone. A leaf holding a coordinate says `measure: 'position'` to take the offset too, as the built-in X and Y do, and `unitScopedPrefUnit` takes the same `measure` option, `'length'` by default:

```ts
'pose.x': pref.number('X', 0, { measure: 'position' }),
'pose.width': pref.number('W', 0, { measure: 'length' }),
```

In quantity, `resolveScoped` is for positions, and the new `resolveScopedLength` and `resolveUnitLength` read a length with no offset.

<!-- entry: breaking api fix -->
