---
'@weasel-js/diagram': minor
---

`StencilGhost` draws a shape at the size a click inserts it at, grown to fit its rows.

Pass it the `font` and `measure` the insert uses. They default as `stencilInsertOps`' do: 12px sans-serif, and an estimate.

```tsx
<StencilGhost stencil={stencil} style={style} font={themeFont(theme)} measure={rendererMeasure} />
```

<!-- entry: fix api visual -->
