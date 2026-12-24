# hud.widgets_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered rect and text widgets, window framing and appearance, hit zones, and window movement and resizing.

## Resizing from the top edge can leave the titlebar unreachable

Medium severity. Confirmed by source inspection in `packages/hud/src/widgets/window/windowDrag.ts` at `createWindowDrag` and `packages/hud/src/widgets/window/window.ts` at `draw`. The move case clamps to the host, while an edge resize can place the new top of a titled window above the canvas. The release does not bring it back, and the draw-time clamp runs only when the host dimensions change. With the same canvas size, the titlebar and close control can stay offscreen and the window can no longer be moved by its titlebar. Keep the titlebar reachable when settling a resize.
