---
'@weasel-js/ui': minor
---

A slider `PropertyField` takes a `parse` beside `format`, so a readout showing a derived value reads typed text back into the real one.

```tsx
<PropertyField kind="number" control="slider" label="Gap" value={gap} min={0} max={1} onChange={setGap}
  format={(v) => `${v * 100}%`} parse={(text) => parseFloat(text) / 100} />
```

<!-- entry: api fix -->
