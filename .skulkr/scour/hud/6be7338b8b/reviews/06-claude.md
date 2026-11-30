## `hud.release` and the point gestures deliver to a widget taken off the HUD since the press
- where: packages/hud/src/tool.ts:85 (releaseAction), packages/hud/src/tool.ts:140 (pointAction)
- scenario: a press lands on a kit button; between `down` and the release (the press handler, a timer, or a React effect) the consumer calls `hud.remove(button)`, which disposes it. The click arrives with the affordance captured at press time and `hud.release` sends `{ type: 'up' }` to the disposed widget, which can run its click handler after disposal. Same for a `doubleclick`/`longpress`/`contextmenu` resolved from a stale affordance. `hud.drag` checks `live(widget, hud)` before every `move`/`up`, and the open-press sweep checks `onHud`, so the HUD answers "does a removed widget still hear the pointer" both ways. Expected: release and the point actions skip a widget for which `live(widget, payload.hud)` is false (release still calls `presses.closed`).
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: line
- cause: missing liveness check on the click/point paths
- confidence: likely

## `useHud(ref)` never attaches if the ref is still empty when its effect first runs
- where: packages/hud/src/react/useHud.ts:28 (useHud)
- scenario: the HUD owner renders `<SceneCanvas ref={ref}>` conditionally (for example after data loads, or behind a Suspense boundary that resolves later). On the first effect run `canvasRef.current` is null, so the effect returns. When the canvas mounts later, `hud`, `canvasRef` (the same object) and `attachOptions` are all unchanged, so the effect never runs again and the HUD is never attached. The doc says it "attaches in an effect after the canvas ref populates", which reads as if it waits for the ref. Expected: either attach once the ref fills in (for example a callback ref or a state flag), or document that the canvas must mount in the same commit as the hook's first effect.
- evidence: read
- severity: low
- fix: packages/hud/src/react/useHud.ts
- size: function
- cause: ref read once in an effect whose deps can't change when the ref fills in
- confidence: likely

## Detaching the HUD contribution drops pending press sweeps, leaving widgets lit
- where: packages/hud/src/openPresses.ts:72 (watch's unwatch), packages/hud/src/tool.ts:213 (createHudContribution attach)
- scenario: a long-press spends a press on a stepper chip (its `up` never comes), and the finger lifts. `pointerup` schedules the sweep on a 0 ms timeout. In that same task the canvas unmounts or the contribution is replaced (`useHudContribution`'s memo changes when the theme changes, which re-attaches). The unwatch clears the pending timeout and nothing else sends `cancel`, so the chip stays pressed and a held stepper keeps repeating on the HUD, which outlives the attachment. The same happens to any press still open at detach. Expected: on unwatch, send `cancel` to the presses this window still holds open (as the blur sweep does), rather than dropping them.
- evidence: read
- severity: low
- fix: packages/hud/src/openPresses.ts
- size: function
- cause: teardown clears the timers without closing what they would have closed
- confidence: likely

## Files read
packages/hud/src/accessibleMirror.ts
packages/hud/src/actionParamSchema.ts
packages/hud/src/attach.ts
packages/hud/src/boxShadow.ts
packages/hud/src/colors.ts
packages/hud/src/domFocus.ts
packages/hud/src/fonts/registerDefaultFont.ts
packages/hud/src/glyph.ts
packages/hud/src/host.ts
packages/hud/src/hover.ts
packages/hud/src/hud.ts
packages/hud/src/hudCanvas.fixture.tsx
packages/hud/src/index.ts
packages/hud/src/layerDeps.ts
packages/hud/src/layerDraw.ts
packages/hud/src/measureEnv.ts
packages/hud/src/openPresses.ts
packages/hud/src/pbt.fixture.ts
packages/hud/src/react/index.ts
packages/hud/src/react/useHud.ts
packages/hud/src/react/useLoupe.ts
packages/hud/src/textInputHost.ts
packages/hud/src/tool.ts
packages/hud/src/widget.ts

<!-- done: 3 findings, files read: 24 -->
