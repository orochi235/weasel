# Single review pass for `ui.components.Menu`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 16 files in the [Skulkr partition](.skulkr/partition.json). No tracked source changes were present at review time.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Context-menu event routing, panel lifecycle, and editable rows | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A parent menu can replace a child menu on the same gesture

[useContextMenu.ts](packages/ui/src/components/Menu/useContextMenu.ts#L14) · Low · Source-traced

When a child and its ancestor both attach this hook and both menus resolve, a context-menu gesture on the child opens its menu and prevents the browser default. The event still bubbles to the ancestor. Its handler opens the ancestor menu on the same host, replacing the child menu. The user sees the ancestor's actions even though the child handled the gesture.

No runtime tests were run.
