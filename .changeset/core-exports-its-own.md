---
"@weasel-js/core": major
---

Core exports only what core owns, and each other name is imported from the package that owns it.

1,404 names were on two packages: core re-exported them from geom, routing, renderer, paint, and 16 more. A typecheck lists every import that has to change, and each name keeps its spelling but the ones below. Add the packages you import from to your `package.json`; every one but `@weasel-js/font` is already a dependency of core.

| From `@weasel-js/core` | Import it from |
|---|---|
| `View`, `Rect`, `rectPath`, `PathBuilder`, easings | `@weasel-js/geom` |
| `pathUnion` and the other path booleans | `@weasel-js/geom/booleans` |
| `Action`, `NodeId`, `defineAction`, `defineTool`, `DepSchema` | `@weasel-js/routing` |
| `useActionsRegistry`, `ActionsProvider`, `useDepSource` | `@weasel-js/routing/react` |
| `DrawCommand`, `releaseImage`, `mat3`, `registerProgram` | `@weasel-js/renderer` |
| `Paint`, `Fill`, `Stroke`, color helpers | `@weasel-js/paint` |
| `registerFont` | `@weasel-js/font` |
| `Op`, `History` | `@weasel-js/history` |
| `GestureSpec`, `createLongPressStore` | `@weasel-js/gestures` |
| `useVisibleRaf` | `@weasel-js/react` |

| Core's name | The owner's |
|---|---|
| `Bounds` | `FramedRect` from `@weasel-js/geom` |
| `Vec2` | `Point` from `@weasel-js/geom` |
| `KeySelectionStore` | `SelectionStore` from `@weasel-js/select` |
| `HistoryKernelOptions` | `CreateHistoryOptions` from `@weasel-js/history` |
| `ops.swap` | `createSwapOp` from `@weasel-js/history` |
| `RoutingTool`, `RoutingBounds` and the other `Routing` names | the name without the prefix, from `@weasel-js/routing` or its `/react` entry |

The subpaths `core/renderer`, `core/routing`, and `core/patterns-builtin` are gone: their names are on `@weasel-js/renderer`, `@weasel-js/routing`, and `@weasel-js/renderer/patterns-builtin`. So is `core/mesh`: its names are on `@weasel-js/renderer/mesh`, and importing `@weasel-js/paint-kinds/mesh` registers the mesh kind before the first frame.

<!-- entry: rank=1 breaking api -->
