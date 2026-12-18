---
'@weasel-js/core': major
'@weasel-js/editing': major
'@weasel-js/guides': major
'@weasel-js/path-tools': major
'@weasel-js/diagram': major
'@weasel-js/symmetry': major
'@weasel-js/rig': major
'@weasel-js/kernel3d': major
'@weasel-js/theme': major
---

The selection outline, handles, guides, grid, and other canvas chrome follow the theme, and repaint when it changes.

Each color is a theme token, such as `--wzl-canvas-selection`, `--wzl-canvas-handle`, or `--wzl-canvas-guide`. Dark mode looks as it did; light mode draws deeper colors. To give one canvas its own, pass `chromeColors`:

```tsx
<SceneCanvas chromeColors={{ '--wzl-canvas-selection': '#ff0080' }} />
```

A layer or affordance of your own follows with `chromeColorFrom(data, role)`, where `role` is one of `CHROME_COLORS` or your own `{ token, fallback }`.

The exports that held fixed colors are replaced:

| Before | After |
|---|---|
| `OVERLAY_ROLE_STROKES[role]` | `overlayRoleStroke(role, data)` |
| `PATH_OVERLAY_ROLES[role]` | `pathOverlayRoleStyle(role, data)` |
| `DEFAULT_OVERLAY_STYLE` | `pathOverlayStyleOf(data, style)`, and `PATH_OVERLAY_SIZES` for the sizes |
| `DEFAULT_PORT_FILL`, `DEFAULT_PORT_STROKE` | `CHROME_COLORS.connector`, `DIAGRAM_COLORS.portEdge` |
| `DEFAULT_CONSTRAINT_STYLE` | `PATH_TOOL_COLORS.constraint`, `PATH_TOOL_COLORS.constraintConflict` |
| `AXIS_COLORS[axis]` as a color | `AXIS_COLORS[axis].fallback`, or `resolveChromeColor(AXIS_COLORS[axis], colors)` |

`VIEW_MARKER_DEFAULT_STYLE` no longer has a `stroke`, and a path-edit extension's `marks` is handed `color(role)`.

<!-- entry: rank=10 breaking new api visual -->
