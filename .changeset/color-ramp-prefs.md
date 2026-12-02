---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
'@weasel-js/paint': minor
---

A prefs dropdown can offer color ramps, each drawn as a gradient swatch in the list and on the trigger. `pref.ramp` builds one:

```ts
pref.ramp('Heat colors', 'ice', {
  ice: ['#12233a', '#a9e2f3'],
  gray: { colors: ['#000', '#fff'], space: 'srgb' },
});
```

Its value is the ramp's key. Any enum option may carry a `ramp` of its own. `@weasel-js/ui` exports the swatch as `RampSwatch`, and `@weasel-js/paint` its CSS as `colorRampCss`.

<!-- entry: rank=10 new api -->
