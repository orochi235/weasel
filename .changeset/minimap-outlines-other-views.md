---
'@weasel-js/minimap': minor
---

A minimap can outline other views beside the main one, and dragging an outline moves its view.

```tsx
createMinimapContribution({ rect, markers: [{ id: 'right', source: rightPaneAim }] });
```

`<MinimapCanvas>` takes `markers` too. A marker's `source` is an `AimSource`, or, in the contribution, a view id on
the same canvas.

<!-- entry: rank=5 new api -->
