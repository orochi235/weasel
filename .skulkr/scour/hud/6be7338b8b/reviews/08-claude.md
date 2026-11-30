# hud audit findings

## `hud.release` and the point gestures deliver to a widget already taken off the HUD; `hud.drag` checks first
- where: packages/hud/src/tool.ts:85 (releaseAction), packages/hud/src/tool.ts:150 (pointAction)
- scenario: a widget whose `down` handler (or anything between press and release) removes or disposes it, e.g. a menu row that closes its menu on press. The click that follows resolves the widget from the press's affordance payload and calls `widget.onPointer({ type: 'up' })` on a removed, disposed widget, so a kit widget that asserts it is not disposed can throw, and a hand-written one acts on a dead state. `dragAction` answers the same question with `live(widget, hud)` and drops the event; release, double-click, context-menu and long-press do not. One decision, answered two ways.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts
- size: line
- cause: missing `live(widget, payload.hud)` guard on the immediate actions
- confidence: likely

## The accessible mirror restores the canvas's `aria-owns` / `aria-activedescendant` from a snapshot taken at attach, overwriting later host changes
- where: packages/hud/src/accessibleMirror.ts:66 (mirrorFocusedTree, `restore` in `clear`)
- scenario: the host sets its own `aria-owns` or `aria-activedescendant` on the canvas after `attachHud` (for example, owning a popup it opened). The next time the focused widget changes, loses its tree, or the HUD detaches, `clear()` writes back the values read at attach time, erasing the host's attribute. Also, while a mirror is up, `aria-owns` is set to `ownOwns + root.id` from the old snapshot, dropping whatever the host added since.
- evidence: read
- severity: low
- size: function
- cause: host attributes snapshotted once instead of removing only the mirror's own token
- confidence: sure

## A printable key the focused text-editing widget declines is both run as a canvas shortcut and typed into the edit
- where: packages/hud/src/textInputHost.ts:116 (onInput), packages/hud/src/domFocus.ts:42 (onKeyDown)
- scenario: while a widget's `textInput` edit runs, the hidden input holds DOM focus. A key the widget's `onKey` returns `false` for is not `preventDefault`ed, so per `Widget.onKey` it falls through to the dispatcher's key bindings; the browser also inserts the character into the hidden input, and `onInput` hands it to `textInput.insert`. One key press does two things: e.g. `v` switches tool and inserts "v".
- evidence: read
- severity: low
- fix: packages/hud/src/textInputHost.ts, packages/hud/src/domFocus.ts
- size: function
- cause: the hidden input's default text insertion is not tied to whether the key fell through
- confidence: likely

## `openPresses` keeps the last `pointerdown`'s window and pointer id forever, so a press with no watched `pointerdown` inherits a stale one
- where: packages/hud/src/openPresses.ts:51 (createOpenPresses, `down`)
- scenario: `down` is set on every watched `pointerdown` and cleared only on unwatch. A `hud.press` that no watched `pointerdown` preceded (the case the `Press` doc says leaves window and pointer unknown) instead records the previous press's `pointerId` and window, so a release of the real pointer does not sweep it, and a stuck button stays lit until a window blur.
- evidence: read
- severity: low
- size: line
- cause: `down` not cleared once the press it belongs to is recorded or its pointer ends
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
