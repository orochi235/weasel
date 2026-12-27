---
"@weasel-js/prefs-schema": major
---

A `paint` pref's value is typed `Paint | null`, so a color string no longer compiles as its default.

The paint field draws a color string as no paint. Give the default as a paint, or `null` for none:

```ts
const fill: PrefPaint = { kind: 'paint', name: 'Fill', description: '', default: '#cc8844' };            // before
const fill: PrefPaint = { kind: 'paint', name: 'Fill', description: '', default: { color: '#cc8844' } }; // after
```

A default of a paint kind your app registered needs a cast to `Paint`, as `asPaint` from `@weasel-js/paint-kinds` does.

<!-- entry: breaking fix -->
