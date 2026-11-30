# Findings: hud

## A canvas detaching mid-press leaves the press open forever: unwatch drops the pending sweep and nothing sends `cancel`
- where: packages/hud/src/openPresses.ts:93 (createOpenPresses → watch's unwatch)
- scenario: the user holds a HUD stepper chip that auto-repeats, or long-presses a button (a press no click or drag closes). Before the release's sweep runs, the contribution detaches: the canvas unmounts, or `useHudContribution`'s memo builds a new contribution because the theme changed (`attachOptions` depends on `useThemeOptional()`, so a theme toggle from a shortcut is enough). Unwatch removes the window listeners and `clearTimeout`s every pending sweep, but leaves the presses in `open` and sends them no `cancel`. A recreated contribution has a fresh `createOpenPresses()`, so the old map is orphaned. The widget outlives the attachment ("Widgets outlive the attachment", attach.ts) and stays lit, and a repeating chip keeps repeating: the exact symptom this module exists to prevent. `attach.ts` clears hover on detach for the same reason but has no matching step for presses. It should cancel, on unwatch, the presses made in `win` (or at least run its pending sweeps).
- evidence: read
- severity: low
- fix: packages/hud/src/openPresses.ts, packages/hud/src/tool.ts
- size: function
- cause: teardown drops sweeps without closing presses
- confidence: likely

## `hud.release` and the point actions deliver to a widget already taken off the HUD or disposed, though `hud.drag` refuses
- where: packages/hud/src/tool.ts:91 (releaseAction), packages/hud/src/tool.ts:150 (pointAction)
- scenario: a widget is pressed, then removed with `hud.remove` (and so disposed) before the release, for example a toast or panel the app hides on a timer or from another handler. The click that follows runs `hud.release`, which sends `{ type: 'up' }` to the disposed widget. A button acts on `up`, so a disposed button can still fire its handler. `dragAction` checks `live(widget, hud)` before every `move`/`up`/`cancel`, and `onHud` documents that "a widget taken off it hears nothing more from the pointer". The same question gets two answers, depending on whether the gesture became a click or a drag. `releaseAction` (and `pointAction` for a longpress after removal) should check `live(widget, payload.hud)` as drag does.
- evidence: read
- severity: low
- size: line
- cause: liveness check only on the drag path
- confidence: sure

## A modifier key pressed alone turns on the focus ring after a pointer press
- where: packages/hud/src/domFocus.ts:46 (wireFocus → onKeyDown)
- scenario: the user clicks a focusable widget, which focuses it with `visible: false`, so no ring shows. They then press Shift or Cmd to start a Shift-click, or hit a Cmd-Z shortcut. `onKeyDown` runs `hud.focus(f, { visible: true })` for any key, so the ring appears. `HudDrawCtx.focusVisible` says it follows `:focus-visible`, and browsers do not switch to focus-visible on a modifier-only press or a Ctrl/Meta/Alt chord. This ordinary sequence leaves a keyboard ring on a widget the user is driving with the pointer.
- evidence: read
- severity: low
- size: line
- cause: any keydown counts as keyboard modality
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
