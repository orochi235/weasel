## hud.release and the point actions deliver to a widget taken off the HUD, where hud.drag does not
- where: packages/hud/src/tool.ts:93 (releaseAction), packages/hud/src/tool.ts:150 (pointAction)
- scenario: a widget whose `down` handler removes or disposes it (a dismiss-on-press chip, a window that closes itself) is still the click's affordance payload; `hud.release` sends it `up` and `hud.longPress`/`hud.doubleClick` send their events with no `live(widget, hud)` check, while `hud.drag`'s `onMove`/`onEnd` and the open-press sweep both skip a widget no longer on its HUD. A disposed widget hears pointer input on one path and not on the other.
- evidence: read
- severity: low
- fix: packages/hud/src/tool.ts
- size: line
- cause: liveness checked on the drag path only
- confidence: likely

## useHud never attaches when the canvas ref fills after its effect ran
- where: packages/hud/src/react/useHud.ts:28 (useHud)
- scenario: `useHud(ref)` with `<SceneCanvas ref={ref}>` rendered only after a later state change (a canvas shown once data loads, or behind a tab). The effect runs on mount with `ref.current === null` and returns; the ref object is stable and filling it causes no rerender, so the effect never runs again and the HUD stays unbound, drawing nothing, with no warning. The doc says it "attaches in an effect after the canvas ref populates", which reads as waiting for it.
- evidence: read
- severity: low
- fix: packages/hud/src/react/useHud.ts
- size: function
- cause: effect keyed on a stable ref object
- confidence: likely

## glyphCommands drops a shape's or group's `opacity`
- where: packages/hud/src/glyph.ts:128 (frameFor)
- scenario: a glyph body with `<g opacity="0.4">…</g>` or `<path opacity="0.5" …/>`: `frameFor` copies only `INHERITED` attributes and `shapeCommands` reads only `fill-opacity`/`stroke-opacity`, so the element draws at full alpha where `<Icon>` in the DOM draws it faded. No icon in `packages/icons` uses `opacity=` today, so only a consumer registry reaches it.
- evidence: read
- severity: low
- fix: packages/hud/src/glyph.ts
- size: function
- cause: non-inherited `opacity` never applied as group alpha
- confidence: sure

## Composition text still reaches a focused text widget that became hidden mid-edit
- where: packages/hud/src/textInputHost.ts:84 (onUpdate/onEnd/onInput)
- scenario: a widget is editing (hidden input holds DOM focus), then code hides it (`setHidden(true)` on its window). `sync` reruns only on the widget's `textInput.subscribe` or a focus change, so the input keeps DOM focus; key events blur it through `liveFocused`, but `compositionupdate`/`compositionend`/`input` call `target()?.compose/insert` with no `isFocusable` check, typing into a hidden widget until a key arrives.
- evidence: read
- severity: low
- fix: packages/hud/src/textInputHost.ts
- size: line
- cause: target() not gated on the widget still being focusable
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

<!-- done: 4 findings, files read: 24 -->
