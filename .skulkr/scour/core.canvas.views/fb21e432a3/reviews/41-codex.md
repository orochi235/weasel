# Weasel single-pass review of core.canvas.part1_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 21 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Canvas surfaces, theme redraws, and adapter-backed drawing and picking | 1 |

## D1. Slotted canvases can miss theme changes inside the shadow tree

- Where `packages/core/src/canvas/accentColor.ts:54` (`themeScopeOf`)
- Severity low
- Scenario A light-DOM canvas is assigned to a slot inside a shadow host. A wrapper around that slot supplies the canvas’s inherited accent custom property. Changing the wrapper’s class changes the computed accent, but the watcher follows the canvas’s DOM parents and never observes that wrapper. The accent can stay stale until an unrelated redraw.
- Evidence Static trace. The scope walk follows `parentNode` and shadow hosts, and attribute watches are installed only on that collected scope. No browser probe.

Stopped after the requested single pass.
