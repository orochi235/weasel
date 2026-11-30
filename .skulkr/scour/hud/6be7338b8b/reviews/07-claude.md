# hud audit — blind reviewer findings

## A focused widget that becomes hidden keeps HUD focus, so IME text, the a11y mirror and the live region still go to it
- where: packages/hud/src/textInputHost.ts:105 (onUpdate / onEnd / onInput via `target()`)
- scenario: a HUD text row is editing (the hidden `<input>` holds DOM focus) and the app hides its widget with `setHidden(true)` (a menu or window closed from code). Nothing in `hud.ts` blurs on hide. `domFocus.liveFocused` drops focus only on the next key that reaches `onKeyDown`, and an IME's keys are keyCode 229, which `imeKey` filters out before `on.keydown`. So a Japanese/Chinese composition, or a character from the platform's emoji picker, goes through `target()` to `compose`/`insert` on the hidden widget's edit. Meanwhile `mirrorFocusedTree` keeps the hidden widget's tree in the DOM with the canvas's `aria-activedescendant` pointing into it. The expected result: once its widget hides, the edit stops getting text and the mirror clears, as `isFocusable` (`!w.hidden`) says it should.
- evidence: read
- severity: medium
- fix: packages/hud/src/textInputHost.ts, packages/hud/src/accessibleMirror.ts (or packages/hud/src/hud.ts, to blur a widget the moment it hides)
- size: function
- cause: focus liveness is checked lazily, only on the keydown/keyup path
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

<!-- done: 1 findings, files read: 24 -->
