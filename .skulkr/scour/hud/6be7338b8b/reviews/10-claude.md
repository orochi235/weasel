## Click, double-click, context-menu and long-press actions deliver to a widget already taken off the HUD
- where: packages/hud/src/tool.ts:85 (releaseAction), packages/hud/src/tool.ts:144 (pointAction)
- scenario: the affordance (and its widget) is resolved at press time. A widget removed or disposed between pointerdown and the click (its own `down` handler closes a menu or panel, a timer hides it) or before a long-press fires still gets `{ type: 'up' }` / `longpress` / `contextmenu` from `hud.release` / `pointAction`. `hud.drag` checks `live(widget, hud)` before every event, and `onHud`'s contract says a widget taken off the HUD hears nothing more from the pointer. So one question gets two different answers: the click path runs a disposed widget's release handler (e.g. a button firing its action after removal).
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: function
- cause: missing `live(widget, payload.hud)` guard on immediate actions
- confidence: likely

## The mirror never marks the root node active
- where: packages/hud/src/accessibleMirror.ts:21 (activeIn)
- scenario: a widget whose `accessibleTree.read()` returns a root with `active: true` (e.g. a single-node tree, or a list where the container itself has the keyboard) gets no `aria-activedescendant` on the canvas. `activeIn` only tests children, so the active root is ignored and the canvas's own value is restored.
- evidence: read
- severity: low
- size: line
- cause: recursion starts at children, skips root
- confidence: sure

## A press opened with no watched pointerdown inherits the last pointerdown's window and pointer
- where: packages/hud/src/openPresses.ts:48 (createOpenPresses.opened)
- scenario: `down` is set on every watched pointerdown and is cleared only when that window is unwatched. A later `hud.press` with no watched pointerdown before it (a surface in an unwatched window, or a dispatcher press synthesized without a DOM pointerdown) records the stale `win`/`pointerId`. `endedBy` then ignores releases from the press's real window or pointer, so the press is never swept and the widget stays pressed. It should record `undefined`, as the `Press` doc says.
- evidence: read
- severity: low
- size: line
- cause: `down` not consumed or cleared after the press reads it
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
