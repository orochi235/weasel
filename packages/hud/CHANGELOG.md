# @weasel-js/hud

## 2.1.0

### Minor Changes

- 2d11ec3: A gesture a HUD widget does not claim goes to the topmost widget beneath it that does, and to the scene only when none does, so a wheel-only widget over a button no longer keeps the button from its press or its focus.
  
  `HudHitPayload` gains `claimants`, the widget each gesture goes to; `widget` is still the topmost widget hit, which hover and the cursor follow.
  
  <!-- entry: fix api -->
- cb56bbb: Tabbing into a HUD list rings its active row, as Tab shows focus on every other HUD widget.
  
  A widget that draws its own focus (`focusRing: false`) can read the new `HudDrawCtx.focusVisible`, which is true when the HUD shows focus, as after Tab, and false after a press.
  
  <!-- entry: fix api visual -->
- dfd7e69: A HUD list keeps the height `setBounds` gives it, clipping and scrolling its rows as a list created with `height` does.
  
  Leave `height` out of `setBounds` to move or widen a list while it stays as tall as its rows:
  
  ```ts
  list.setBounds({ x: 40, y: 20, width: 240 });               // follows its rows
  list.setBounds({ x: 40, y: 20, width: 240, height: 120 });  // fixed at 120 px, scrolls
  ```
  
  <!-- entry: fix api behavior -->
- c621102: The loupe carries its own controls: a Vector | Pixel switch across its top and a zoom along its bottom rim.
  
  The zoom stops at `zoomStops` (default `LOUPE_FACTOR_STOPS`, 1× to 64× in doublings); a press or drag on its band sets the factor. `controls: false` leaves both off. When either control changes the lens, `onModeChange` and `onFactorChange` report it, so the app can write the change back to wherever it keeps them; `useLoupe`'s events take the same two.
  
  <!-- entry: rank=10 new api visual -->
- ac43da6: The loupe's zoom and mode switch ring it outside its rim, on one arc, and show only while the pointer is near the lens or presses it.
  
  `icons` and `modeIcons` give each mode an icon, drawn in its segment with the caption beside it. A round lens with no `bounds` starts at (48, 48), clear of the canvas edge for its ring.
  
  <!-- entry: rank=5 new api visual -->
- 7d11e12: The loupe is round by default: a bare circle moved by its interior and resized from its rim, with no titlebar or close box.
  
  Pass `shape: 'rect'` to `createLoupe` (or `useLoupe`'s settings) for the titled window it was before. Prefer the round lens unless the lens needs a title or must be closed from its own chrome. A round lens with no `bounds` starts 200 px across.
  
  <!-- entry: rank=10 new api behavior visual -->
- 4a6a520: `@weasel-js/hud/react` exports the loupe's prefs and controls as schemas.
  
  `loupePrefsSchema` is its mode and magnification, as a prefs group to mount in an app's schema; `loupeControlsSchema` is its switch, mode, magnification, color readout, and Copy button.
  
  <!-- entry: api -->
- c621102: A loupe being dragged to a new spot shows its picture at a third opacity, so what it is moving over shows through.
  
  A HUD window reports the drag as `moving`, true while a press is moving it.
  
  <!-- entry: new api visual -->
- 884628c: A HUD menu's row for the open page is `aria-current="page"` to a screen reader, as the DOM menu's is; `HudAccessibleNode` takes `current: 'page'` for it.
  
  <!-- entry: fix api -->
- 1cba0fe: A HUD menu on a canvas in an iframe or popout closes on a wheel, a blur, or a resize in that canvas's own window. `Hud.canvasWindow()` gives that window, from the new optional `HudHost.window`, which `attachHud` fills in.
  
  <!-- entry: fix api -->
- a3379d9: A HUD context menu keeps its highlight, open submenus and what is being typed when the open menu redraws, and writes a typed value only as it closes or Enter is pressed.
  
  `createMenuWidget` returns a `MenuWidget`, whose `setEntries(entries)` draws new entries in place of the open menu's, keeping each row's state by `key`, as `MenuController.setEntries` does.
  
  <!-- entry: fix api -->
- 9145e7b: Copy, cut, and paste work in a HUD menu's text row, as they do in the DOM menu's field.
  
  A widget's `HudTextInput` can give `selection()` and `cut()`, which the HUD's hidden input reads when the platform copies or cuts; a paste arrives through `insert`.
  
  <!-- entry: fix api -->
- 7d11e12: A HUD window can be round: `shape: 'round'` makes it a circle that clips its content and resizes from its rim.
  
  It sits in square bounds, takes presses only inside the circle, and a rim drag keeps it square.
  
  ```ts
  hud.window({ id: 'lens', title: 'Lens', shape: 'round', x: 24, y: 24, width: 200, height: 200, content });
  ```
  
  A round window is always bare. A `'pass'` interior is ringed by a grip band that moves it. A widget declares `shape: 'round'` to have its content clipped and its focus ring drawn round.
  
  <!-- entry: rank=5 new api -->
- 4a6a520: `useThemeUiFont` sets HUD text in the theme's UI face.
  
  It answers that face from `@weasel-js/hud/react`, enrolled as a canvas font, for `useHud(ref, { font })`.
  
  `uiFontFamily(stack)` is the parse under it: the first family of a CSS font list, or `sans-serif` where there is none or a `var()` computes it.
  
  <!-- entry: api -->
- cf127d0: A loupe's aim takes a third mode, `'glass'`, which aims at the lens's own center so the lens shows what it sits over, and labkit's `LensAim` is now that same `LoupeAimMode`.
  
  `createLoupeModel({ aimMode: 'glass' })` and `setAimMode('glass')` aim there; `aimAt` takes a point only under `'follow'`. Switching mode leaves the aim where it stands. hud's `LoupeAimMode` re-export widens with it.
  
  <!-- entry: api -->
- cdaaec6: A loupe can pin its aim to a spot on the canvas, held there as the view pans and zooms.
  
  The ring around a `createLoupe` lens carries a pin: drag it onto the canvas to pin the aim where it drops, drag the
  dashed target circle to move it, drag it back onto the lens or click the pin to let the aim follow the pointer again.
  While the ring shows, a dashed line runs from the pin to its target.
  
  ```ts
  loupe.pinAt({ x, y });          // screen point; held as the world point under it
  loupe.setAimMode('follow');     // or 'pinned', at the aim now
  createLoupe({ ..., aimMode: 'pinned', pinIcon: icon('ui:pin'), camera: api.getView, onAimModeChange });
  ```
  
  `LoupeSurface` takes optional `worldAt` and `pointFor` to hold a pin in content space, and `LoupeModel` gains
  `aimMode`, `setAimMode` and `pinAt`. `useLoupe` passes the canvas's camera, and takes `pinIcon` in its settings and
  `onAimModeChange` in its events.
  
  <!-- entry: new api -->

### Patch Changes

- baa213e: A pointer on a canvas with a border or padding lands on the pixel under it, in every client-to-canvas mapping and readback.
  
  `clientToCanvas`, `canvasToClient`, `dragPointOf`, `<SceneCanvas>`'s `clientToWorld`, `useHandleDrag` and `useElementSize` now measure an element's content box, inside its border and padding, where they measured its border box. Code that offset these results by a border or padding of its own should drop that offset.
  
  <!-- entry: rank=5 fix behavior -->
- b08e796: A blank number row's minus chip is drawn live, since a press on it lands on the row's minimum.
  
  <!-- entry: fix visual -->
- 4437a2d: A HUD menu number row with no value mutes the step chip that cannot move it from its minimum, rather than drawing it live.
  
  <!-- entry: fix visual -->
- d052d19: A window blur forgets the pointerdown it interrupted, so a later HUD press no pointerdown preceded closes on any release.
  
  <!-- entry: fix -->
- 5c28796: A HUD widget that stops declaring `deps` and later declares them again draws afresh, rather than reusing the frame it cached before.
  
  <!-- entry: fix visual -->
- 679dc85: A HUD widget with `deps` that draws from `focusVisible` redraws when the HUD starts or stops showing focus, even while another widget holds it.
  
  <!-- entry: fix visual -->
- d052d19: A HUD widget that throws when its press is canceled no longer leaves the other pressed widgets stuck; the error is logged.
  
  <!-- entry: fix -->
- df1ba3a: A click at the start of a right-to-left stretch after left-to-right text in a HUD text row puts the caret before that stretch, rather than one character into it.
  
  <!-- entry: fix -->
- df1ba3a: A click in a long HUD text row places the caret without measuring the text once per character.
  
  <!-- entry: perf -->
- df1ba3a: A HUD text row's caret and selection end where the next character is drawn, kerning included, rather than where the character before ends alone.
  
  <!-- entry: fix -->
- df1ba3a: A HUD text row's caret and selection kern across a soft hyphen as the text is drawn, with a bidi engine registered.
  
  <!-- entry: fix -->
- 8cab65f: An input method composition in a HUD text edit no longer commits into another edit focused mid-composition; the first edit's preedit is cleared.
  
  <!-- entry: fix -->
- d052d19: Removing the HUD contribution from a canvas cancels the HUD presses still open through it, so a held stepper stops repeating.
  
  <!-- entry: fix -->
- b74d78d: A HUD widget removed or disposed during a drag hears none of that drag's later moves or its end.
  
  <!-- entry: fix -->
- b5e8768: A HUD label cut with an ellipsis keeps the longest start that fits, even where the face kerns a letter against the ellipsis.
  
  <!-- entry: fix -->
- b5e8768: HUD buttons, lists, and window titles cut an overflowing label with an ellipsis on a runtime without `Intl.Segmenter`, rather than throwing.
  
  <!-- entry: fix -->
- 53906fd: A HUD label with emoji is sized right before its face loads, each emoji counting as one character rather than two.
  
  <!-- entry: fix -->
- 3b20bd6: The HUD, the loupe and its ring take their clicks and drags under any tool, the eyedropper and the hand included.
  
  A layer hit can say it floats over the canvas with `LayerHit.floats` (carried to `AffordanceHit.floats`), and
  `THROUGH_CHROME` no longer reaches through such a hit; the HUD's hits float.
  
  <!-- entry: fix api -->
- d86eeb3: Switching to another app or window and back keeps the HUD's focused widget, its focus ring, and a running text edit.
  
  <!-- entry: fix -->
- 59e96be: `glyphCommands` reads single-quoted attributes and spaces around `=`, keeping a parent group's transform and styles.
  
  <!-- entry: fix visual -->
- 5127cff: A HUD widget hidden while pressed no longer activates on release: its press ends with `cancel`, and a hidden widget hears no further pointer gestures.
  
  <!-- entry: fix -->
- 068a7fc: An input method's candidate window follows a HUD text edit when the canvas moves on the page without a scroll or a resize, as when a banner above it opens.
  
  <!-- entry: fix -->
- 4a64696: During a HUD text edit, the input method's candidate window stays at the caret when the page scrolls or the canvas resizes.
  
  <!-- entry: fix -->
- 3d3c0ad: A HUD keeps a canvas's own `aria-owns` and `aria-activedescendant`, adding its own while a widget with an accessible tree is focused.
  
  <!-- entry: fix -->
- a22c99f: A HUD widget whose `deps` read `focusVisible` redraws when they change while its focus ring shows.
  
  <!-- entry: fix visual -->
- 15d7514: A focused HUD list whose rows went empty and came back puts the keyboard on its selected row, or its first.
  
  <!-- entry: fix -->
- 23abfd9: A focused HUD list scrolls its keyboard row back into view when `setRows` moves that row, so Enter never activates a row out of sight.
  
  <!-- entry: fix -->
- 473e244: Wheel-scrolling a HUD list moves its hover highlight to the row now under the pointer.
  
  <!-- entry: fix visual -->
- d052d19: A new press from a pointer whose release was lost cancels the HUD widget it left pressed before pressing again.
  
  <!-- entry: fix -->
- 96de3d5: A routing-only HUD contribution installed on several canvases aims only the loupes on the canvas under the pointer, and tells only that canvas's loupes when the pointer leaves.
  
  <!-- entry: fix -->
- 9dc3d11: The loupe's zoom draws as a bare line with no band behind it, and its mode switch sets its icons and captions along the arc.
  
  <!-- entry: visual -->
- df8a7cf: A pixel loupe aimed near the canvas's edge keeps the aimed-at pixel in the middle of the lens, showing its backdrop where the canvas ends, rather than stretching the nearest full crop across it.
  
  <!-- entry: fix visual -->
- ac43da6: A loupe aimed where nothing is drawn shows its picture see-through, as it does while being moved.
  
  <!-- entry: behavior visual -->
- 17fc98a: `useLoupe` builds its lens again over a new canvas given under the same ref, rather than reading and drawing the old one.
  
  <!-- entry: fix -->
- 3fa9347: The loupe ring's zoom labels stand along the arc, and its text is 4 px larger.
  
  Its labels and marks are edged in the surface color, so they read over anything.
  
  <!-- entry: visual -->
- 17fc98a: Replacing `useLoupe`'s vector source repaints the lens, and `onColorChange` reports the color under the aim in the new picture.
  
  <!-- entry: fix -->
- a3c1ae4: The loupe's zoom labels draw their `×` as tall as a `+`, where Oswald's own `×` read as a dot.
  
  A label set with `textAlong` or `textAt` may be a list of runs, each with its own `scale` of the font size.
  
  <!-- entry: visual -->
- a655d4f: The loupe's zoom track is drawn 60% as thick as its thumb.
  
  <!-- entry: visual -->
- 849c105: HUD text measurement gives a character its face lacks the width of the fallback glyph drawn for it, and an emoji sequence the width of its one color glyph, so a label that measures as fitting no longer overflows.
  
  <!-- entry: fix visual -->
- 40d7637: Typing a letter before a lone combining mark in a HUD menu's text row leaves the caret after the combined character, so Backspace deletes all of it.
  
  <!-- entry: fix -->
- 25a46dc: A HUD menu text row puts its caret, selection, and click targets on the drawn text when the typed text ends in spaces.
  
  <!-- entry: fix visual -->
- b6558dd: A held number chip in a HUD menu stops stepping once its row is redrawn away or disabled, or its submenu closes, while the pointer stays still.
  
  <!-- entry: fix -->
- b6558dd: A second press in a HUD menu ends a held number chip's stepping, starting a new hold only when it lands on a chip.
  
  <!-- entry: fix -->
- a7ce278: Releasing a HUD menu's step chip press over another row no longer runs that row.
  
  <!-- entry: fix -->
- e3f6f2f: A HUD menu draws the row for the open page bold, as the DOM menu does, and sizes its panel to that bold label. A `measure` option now receives the weight to measure in.
  
  <!-- entry: fix visual -->
- eb3152d: A HUD menu dismissed while a text row's setter throws on what was typed still stops its submenu timers and held steppers.
  
  <!-- entry: fix -->
- 2b1ac5c: Closing or detaching a HUD menu gives focus back to the widget that had it only when no other widget took focus as the menu came down.
  
  <!-- entry: fix -->
- df39e36: The input method's candidate window follows a HUD menu text row's caret when the menu is laid out again, as when its font finishes loading.
  
  <!-- entry: fix -->
- 9cb3b33: On a Mac, Ctrl+Backspace and Ctrl+Delete delete a character in a HUD menu's text row, and Ctrl+Left and Ctrl+Right go to the line's ends, as in a Mac text field.
  
  <!-- entry: fix -->
- 0154207: A HUD menu number row with a long suffix sizes its value cell to fit the text, so the value no longer draws over its step chips; held narrower, the value ends with `…`.
  
  <!-- entry: fix visual -->
- 92c6c6b: A HUD menu opened from a button with `side: 'top'`, `'left'`, or `'right'` opens on that side of the button, as the DOM menu does.
  
  <!-- entry: fix -->
- 1cba0fe: A press outside a HUD menu closes it even when the HUD's focus does not change, as with a menu opened from a DOM button or a press on a control that keeps focus where it is.
  
  <!-- entry: fix -->
- aa22c10: A HUD menu's color picker offers each palette color once, however the palette spells it, so a screen reader hears one checked swatch.
  
  <!-- entry: fix -->
- da73324: A press in a HUD menu's text row while an input method is composing puts the caret where the press lands in the text as drawn.
  
  <!-- entry: fix -->
- 2b1ac5c: A HUD menu replaced while a text row's setter opens another menu as it commits leaves only that newest menu on the HUD, focused and closable.
  
  <!-- entry: fix -->
- 2b1ac5c: A HUD menu dismissed by focus moving elsewhere no longer holds on to the widget it would have given focus back to.
  
  <!-- entry: fix -->
- fe1ced7: An open HUD menu moves back inside the canvas when the canvas changes size, even with no window resize.
  
  <!-- entry: fix -->
- 6bed0ea: A HUD menu item's accessible name includes the shortcut drawn beside it, as the DOM menu's does.
  
  <!-- entry: fix -->
- 5e99499: A HUD menu's color picker marks a swatch checked only when choosing it keeps the held color's alpha, so an opaque swatch is not checked for a translucent color.
  
  <!-- entry: fix -->
- 39080fb: Tab while typing into a HUD menu's text row keeps what was typed and closes the menu, as it does when nothing is being typed.
  
  <!-- entry: fix -->
- 1d04b51: A HUD menu text row draws its value where typing into it sets the text, so the first click into the row puts the caret where it was aimed.
  
  <!-- entry: fix visual -->
- 38fa5f1: Space starts typing into a highlighted HUD menu text row as Enter does, and Enter held with Ctrl, Meta, or Alt starts nothing, as in the DOM menu.
  
  <!-- entry: fix -->
- 9bc925e: Word moves and word deletes in a HUD menu's text row step by one word in Chinese, Japanese, and Thai written without spaces, rather than across the whole phrase.
  
  <!-- entry: fix -->
- c8c6949: A HUD widget held by one pointer keeps its press when another pointer is released or canceled.
  
  <!-- entry: fix -->
- c8c6949: A HUD widget no longer hears a `cancel` after its canvas detaches in the same task as a pointer release.
  
  <!-- entry: fix -->
- b4dc95e: A HUD widget removed or disposed after a press no longer hears that press's click, double-click, long-press, right-click or wheel.
  
  <!-- entry: fix -->
- c729c25: A round HUD widget whose bounds are not square clips its content to, and rings its focus around, the circle inscribed in them, rather than an ellipse filling them.
  
  <!-- entry: fix visual -->
- d052d19: A second pointer pressing a HUD widget another pointer holds is ignored: it no longer presses, releases, or cancels the held press.
  
  <!-- entry: fix -->
- 53906fd: HUD text measurement gives a soft hyphen no width and kerns across it, as the renderer draws it, so a label that fits is no longer cut with an ellipsis.
  
  <!-- entry: fix -->
- 801814f: A click or drag that began on a HUD widget since removed or disposed is no longer claimed by the HUD, which had nothing to deliver it to.
  
  <!-- entry: fix -->
- 509d1d6: A HUD moves focus from a widget hidden since it took focus by that widget's declared `tabOrder`, so it no longer skips widgets that come after it in tab order.
  
  <!-- entry: fix -->
- 8213335: A HUD text edit takes text the browser inserts on its own, such as a drop, a paste left to the browser, or a mobile keyboard's replacement, rather than discarding it.
  
  <!-- entry: fix -->
- 3c79b9c: A HUD text edit on a canvas inside a shadow root takes focus for input methods, and a press on the canvas mid-edit keeps the edit running.
  
  <!-- entry: fix -->
- 4b776e8: A theme change restyles a HUD from `useHud` or `useHudContribution` in place, so an open menu, a running edit, and widget focus survive a mode switch.
  
  <!-- entry: fix -->
- e9a5a28: `useHud` moves the HUD to the canvas a new ref object points at when a render passes a different ref.
  
  <!-- entry: fix -->
- d986aa2: A rectangular HUD window draws its border inside its bounds, as a round window does, rather than half outside them.
  
  <!-- entry: fix visual -->
- 90b57e3: A HUD window's `onContentClick` fires only when the press is released inside the interior, never at a point on its frame.
  
  <!-- entry: fix -->
- 033785b: A HUD window closes only from a press on its drawn close box; the titlebar above and below the box moves the window.
  
  <!-- entry: fix -->
- 8ae1856: A HUD window drawn before its canvas has a size keeps the place `setBounds` or a title drag gives it, not the top-left corner.
  
  <!-- entry: fix -->
- 992f2d2: A loupe hidden and shown again reports the color under its aim as soon as it shows, and reports no color while hidden.
  
  <!-- entry: fix -->
- 5e81514: A loupe's zoom, mode switch, and pin hide when the pointer leaves the canvas, as they do when it moves away from the lens.
  
  <!-- entry: fix visual -->
- 4b62cbe: Canceling a drag of a loupe's pin puts the pin back on the content it held, even when the canvas panned or zoomed during the drag.
  
  <!-- entry: fix -->
- 6b19c04: A loupe's docked pin shows pressed from the moment it is pressed, not only once the press starts to drag.
  
  <!-- entry: fix visual -->
- 25ffa5a: A loupe's pin keeps following a drag that pauses long enough for a long press, and drops where it is let go.
  
  <!-- entry: fix -->
- 3cf147d: A disposed pixel-mode loupe no longer asks the HUD for a redraw when a read it had in flight fails.
  
  <!-- entry: fix -->
- 3ce0d8b: Dropping a rect loupe's pin back on its dock or its controls lets the lens follow again, as it does on a round loupe.
  
  <!-- entry: fix -->
- 3414979: Canceling a drag along a loupe's zoom puts the lens back at the factor it had before the press.
  
  <!-- entry: fix -->
- 7e81d45: A context menu shows a pointer cursor over each row a click acts on, and the default cursor over a disabled one.
  
  <!-- entry: behavior -->
- 17eda31: `resolveStanceSlots` substitutes a stance slot's `var()` references, so a HUD window draws the color its DOM twin shows.
  
  <!-- entry: fix visual -->
- Updated dependencies [bc35378]
- Updated dependencies [438a8c1]
- Updated dependencies [a1d98a0]
- Updated dependencies [3e8fc21]
- Updated dependencies [e523976]
- Updated dependencies [3e8fc21]
- Updated dependencies [b7f7302]
- Updated dependencies [a7e7688]
- Updated dependencies [3e8fc21]
- Updated dependencies [8397c59]
- Updated dependencies [a7e7688]
- Updated dependencies [f4282a3]
- Updated dependencies [1efdcd2]
- Updated dependencies [42c7ed4]
- Updated dependencies [6d16142]
- Updated dependencies [0878cc2]
- Updated dependencies [31a6ec9]
- Updated dependencies [0b72737]
- Updated dependencies [5070bce]
- Updated dependencies [d7e6ec9]
- Updated dependencies [1a3ff23]
- Updated dependencies [9465e57]
- Updated dependencies [cc6dfac]
- Updated dependencies [046ad24]
- Updated dependencies [88c228a]
- Updated dependencies [ffa1c8f]
- Updated dependencies [72a19a3]
- Updated dependencies [811538f]
- Updated dependencies [c485cfe]
- Updated dependencies [86209b8]
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [849b1bb]
- Updated dependencies [b4fe694]
- Updated dependencies [fc04068]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [bef097d]
- Updated dependencies [4a2ed88]
- Updated dependencies [666d237]
- Updated dependencies [a590073]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [0b2ffb4]
- Updated dependencies [8d63757]
- Updated dependencies [151f135]
- Updated dependencies [1037ed5]
- Updated dependencies [87c726d]
- Updated dependencies [c41cea8]
- Updated dependencies [2fd4ab0]
- Updated dependencies [308279c]
- Updated dependencies [c548ce2]
- Updated dependencies [0d047f2]
- Updated dependencies [31a3d8b]
- Updated dependencies [290f25d]
- Updated dependencies [6452970]
- Updated dependencies [3ee2605]
- Updated dependencies [3dc80cc]
- Updated dependencies [4220ba5]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [27761ce]
- Updated dependencies [9115654]
- Updated dependencies [a30751b]
- Updated dependencies [6b596e9]
- Updated dependencies [6b596e9]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [6676d49]
- Updated dependencies [b805f82]
- Updated dependencies [ee8db5c]
- Updated dependencies [48f7804]
- Updated dependencies [bd76124]
- Updated dependencies [baa213e]
- Updated dependencies [69eb32b]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [302faa9]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [6db7ed9]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [33a4708]
- Updated dependencies [ce5f910]
- Updated dependencies [ce5f910]
- Updated dependencies [33a4708]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [ba8d7c3]
- Updated dependencies [4ca5c5f]
- Updated dependencies [d5cb06c]
- Updated dependencies [ca37798]
- Updated dependencies [4d10546]
- Updated dependencies [4d86107]
- Updated dependencies [928bd5d]
- Updated dependencies [3f83ef0]
- Updated dependencies [e740fa6]
- Updated dependencies [5fd2d09]
- Updated dependencies [e7e3ca5]
- Updated dependencies [f20d270]
- Updated dependencies [335a399]
- Updated dependencies [93eccb6]
- Updated dependencies [4624ff8]
- Updated dependencies [f79f779]
- Updated dependencies [f858800]
- Updated dependencies [b0c456e]
- Updated dependencies [6233580]
- Updated dependencies [2325859]
- Updated dependencies [bb7f5c5]
- Updated dependencies [95f36a7]
- Updated dependencies [26174dc]
- Updated dependencies [bf7a63d]
- Updated dependencies [dab0c2f]
- Updated dependencies [5a9f38a]
- Updated dependencies [168b9ca]
- Updated dependencies [5aba3e7]
- Updated dependencies [d8a8c4c]
- Updated dependencies [10bd659]
- Updated dependencies [4624ff8]
- Updated dependencies [40de5b4]
- Updated dependencies [e3725d2]
- Updated dependencies [3ee731c]
- Updated dependencies [abfb703]
- Updated dependencies [da33fbb]
- Updated dependencies [b26dcba]
- Updated dependencies [3b3f702]
- Updated dependencies [fe1bbf6]
- Updated dependencies [5c2ce58]
- Updated dependencies [621d6c9]
- Updated dependencies [38be96f]
- Updated dependencies [38be96f]
- Updated dependencies [68a3993]
- Updated dependencies [0abc627]
- Updated dependencies [eb84643]
- Updated dependencies [9f4df09]
- Updated dependencies [9f4df09]
- Updated dependencies [ee83f5d]
- Updated dependencies [a91bb6d]
- Updated dependencies [d6aaf2e]
- Updated dependencies [1b473de]
- Updated dependencies [3eb5dc0]
- Updated dependencies [df11d3a]
- Updated dependencies [a5bc9d3]
- Updated dependencies [9ee4d27]
- Updated dependencies [59e4f64]
- Updated dependencies [b3ee98e]
- Updated dependencies [29dbc06]
- Updated dependencies [430b1bc]
- Updated dependencies [a23fdb3]
- Updated dependencies [43d0401]
- Updated dependencies [b29f53b]
- Updated dependencies [067d3d0]
- Updated dependencies [08efae5]
- Updated dependencies [a3f33dd]
- Updated dependencies [2c35445]
- Updated dependencies [e9d6d17]
- Updated dependencies [7b08c24]
- Updated dependencies [7b08c24]
- Updated dependencies [28ea14a]
- Updated dependencies [af5107d]
- Updated dependencies [483e992]
- Updated dependencies [4908451]
- Updated dependencies [00efc8b]
- Updated dependencies [2aa343e]
- Updated dependencies [d5dedd5]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [336ce67]
- Updated dependencies [46c1467]
- Updated dependencies [3c4bc97]
- Updated dependencies [d0c5a1a]
- Updated dependencies [285a0ac]
- Updated dependencies [aa72563]
- Updated dependencies [610ea19]
- Updated dependencies [5c0d3ec]
- Updated dependencies [d8aa140]
- Updated dependencies [0201499]
- Updated dependencies [0201499]
- Updated dependencies [f31c2f6]
- Updated dependencies [ede6285]
- Updated dependencies [6476bac]
- Updated dependencies [3c8bd0a]
- Updated dependencies [c1c5b39]
- Updated dependencies [6568d5f]
- Updated dependencies [ff1e0a6]
- Updated dependencies [c3d6d7a]
- Updated dependencies [eedb0a1]
- Updated dependencies [87895ba]
- Updated dependencies [ecd2f96]
- Updated dependencies [e4e6b02]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [6906ac1]
- Updated dependencies [231b4d1]
- Updated dependencies [72f85e3]
- Updated dependencies [dd9d327]
- Updated dependencies [e6c6dbe]
- Updated dependencies [8076873]
- Updated dependencies [5de4459]
- Updated dependencies [40dcf8a]
- Updated dependencies [baa213e]
- Updated dependencies [ad4d6b7]
- Updated dependencies [f998f22]
- Updated dependencies [8bec8e8]
- Updated dependencies [398c051]
- Updated dependencies [b6bfd02]
- Updated dependencies [5a05dc6]
- Updated dependencies [ff26c2b]
- Updated dependencies [7abad11]
- Updated dependencies [8824371]
- Updated dependencies [6d49d7f]
- Updated dependencies [c6d5510]
- Updated dependencies [d79661e]
- Updated dependencies [b5984cb]
- Updated dependencies [b5984cb]
- Updated dependencies [e1b402f]
- Updated dependencies [79a0d80]
- Updated dependencies [52b21c2]
- Updated dependencies [6b9b809]
- Updated dependencies [686dc45]
- Updated dependencies [9bd340e]
- Updated dependencies [4b276ee]
- Updated dependencies [8614bae]
- Updated dependencies [ecfb9ef]
- Updated dependencies [cedc7f4]
- Updated dependencies [52a2e7a]
- Updated dependencies [bbc0e03]
- Updated dependencies [4d5e307]
- Updated dependencies [6e1eabc]
- Updated dependencies [6095ff4]
- Updated dependencies [7c53362]
- Updated dependencies [cf99830]
- Updated dependencies [6469cf7]
- Updated dependencies [3a913ab]
- Updated dependencies [a330f21]
- Updated dependencies [7985c0e]
- Updated dependencies [690051a]
- Updated dependencies [b29c1b5]
- Updated dependencies [71c9ea8]
- Updated dependencies [a0cfddf]
- Updated dependencies [6e1eabc]
- Updated dependencies [6e1eabc]
- Updated dependencies [97abf23]
- Updated dependencies [06adf72]
- Updated dependencies [c9e1e27]
- Updated dependencies [3baffa4]
- Updated dependencies [bee2a8d]
- Updated dependencies [691626e]
- Updated dependencies [f0236d6]
- Updated dependencies [ac0af96]
- Updated dependencies [e517eed]
- Updated dependencies [5e5440a]
- Updated dependencies [f1aa9e1]
- Updated dependencies [1764394]
- Updated dependencies [ed1c6ab]
- Updated dependencies [f3f5de7]
- Updated dependencies [7e351d6]
- Updated dependencies [4fb2c3f]
- Updated dependencies [4ddd970]
- Updated dependencies [bdfce39]
- Updated dependencies [b259cf4]
- Updated dependencies [69ebdf4]
- Updated dependencies [34ed71f]
- Updated dependencies [06e9b38]
- Updated dependencies [47813e7]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [3c63025]
- Updated dependencies [2071ff7]
- Updated dependencies [f06144c]
- Updated dependencies [7677c3d]
- Updated dependencies [ad83ec8]
- Updated dependencies [87648e4]
- Updated dependencies [ae0146a]
- Updated dependencies [9259e31]
- Updated dependencies [e2d3cda]
- Updated dependencies [51e28af]
- Updated dependencies [a107245]
- Updated dependencies [7f08c95]
- Updated dependencies [257c586]
- Updated dependencies [f3e546f]
- Updated dependencies [7340865]
- Updated dependencies [03ca649]
- Updated dependencies [986d80f]
- Updated dependencies [439c435]
- Updated dependencies [afd054a]
- Updated dependencies [9258526]
- Updated dependencies [06772ad]
- Updated dependencies [06772ad]
- Updated dependencies [63397f2]
- Updated dependencies [19592d9]
- Updated dependencies [db89f15]
- Updated dependencies [e3170b6]
- Updated dependencies [711cc95]
- Updated dependencies [bef3d75]
- Updated dependencies [3f63990]
- Updated dependencies [ed5a9d9]
- Updated dependencies [e56adaa]
- Updated dependencies [76131cb]
- Updated dependencies [84f7050]
- Updated dependencies [1769baa]
- Updated dependencies [8109259]
- Updated dependencies [dbd2a72]
- Updated dependencies [6a25861]
- Updated dependencies [31a2a2f]
- Updated dependencies [0fe4bda]
- Updated dependencies [cba4607]
- Updated dependencies [fb28526]
- Updated dependencies [e1bf87d]
- Updated dependencies [3bcef0c]
- Updated dependencies [faa0284]
- Updated dependencies [2de1f8c]
- Updated dependencies [3a4da7f]
- Updated dependencies [d58ee06]
- Updated dependencies [bd9aef0]
- Updated dependencies [660a027]
- Updated dependencies [94d162d]
- Updated dependencies [2664f99]
- Updated dependencies [522edd7]
- Updated dependencies [879cd9e]
- Updated dependencies [a2e9909]
- Updated dependencies [dd90579]
- Updated dependencies [5f748e0]
- Updated dependencies [03d5beb]
- Updated dependencies [42d6f6c]
- Updated dependencies [d16ef7f]
- Updated dependencies [715fd54]
- Updated dependencies [b0dfead]
- Updated dependencies [f3b2880]
- Updated dependencies [eb3852e]
- Updated dependencies [ba05ebc]
- Updated dependencies [430ffc6]
- Updated dependencies [8a87d65]
- Updated dependencies [c75b9b3]
- Updated dependencies [dba851b]
- Updated dependencies [12715e0]
- Updated dependencies [2f47363]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [12715e0]
- Updated dependencies [5855bcb]
- Updated dependencies [7183b23]
- Updated dependencies [59dc058]
- Updated dependencies [e1c0732]
- Updated dependencies [2d9b391]
- Updated dependencies [66671b3]
- Updated dependencies [cc1b667]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [6c82a4f]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [c7f65f8]
- Updated dependencies [bbf3c4f]
- Updated dependencies [f64af0e]
- Updated dependencies [5855bcb]
- Updated dependencies [fc36f80]
- Updated dependencies [ea4a417]
- Updated dependencies [116dc39]
- Updated dependencies [89c2a72]
- Updated dependencies [dd17172]
- Updated dependencies [5a6ed70]
- Updated dependencies [3a7a107]
- Updated dependencies [32fc756]
- Updated dependencies [ce4abcc]
- Updated dependencies [2e833ea]
- Updated dependencies [4aec249]
- Updated dependencies [1edba2b]
- Updated dependencies [c0691a3]
- Updated dependencies [ccd69c6]
- Updated dependencies [4e6783a]
- Updated dependencies [4776375]
- Updated dependencies [c4a6968]
- Updated dependencies [150c07a]
- Updated dependencies [150c07a]
- Updated dependencies [9eeda8b]
- Updated dependencies [fe7bbd5]
- Updated dependencies [6fa569f]
- Updated dependencies [1f12425]
- Updated dependencies [452d863]
- Updated dependencies [fac8426]
- Updated dependencies [e5d583a]
- Updated dependencies [af6af1d]
- Updated dependencies [e16feba]
- Updated dependencies [e1fec2f]
- Updated dependencies [280658c]
- Updated dependencies [a356a62]
- Updated dependencies [1c0f492]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [279f6ab]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [aaffe77]
- Updated dependencies [352bf28]
- Updated dependencies [443c80a]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [64b1eff]
- Updated dependencies [e306828]
- Updated dependencies [42bfd37]
- Updated dependencies [8e28a3d]
- Updated dependencies [fc57a09]
- Updated dependencies [9c9a951]
- Updated dependencies [a9cb52f]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [7aaecfc]
- Updated dependencies [09c5357]
- Updated dependencies [d921b66]
- Updated dependencies [15b61ea]
- Updated dependencies [6ac470b]
- Updated dependencies [888d68b]
- Updated dependencies [ea5fb2c]
- Updated dependencies [2e1bdf4]
- Updated dependencies [34c975f]
- Updated dependencies [20ad0f4]
- Updated dependencies [2e1bdf4]
- Updated dependencies [20ad0f4]
- Updated dependencies [7890516]
- Updated dependencies [2e1bdf4]
- Updated dependencies [b736596]
- Updated dependencies [2e1bdf4]
- Updated dependencies [0bbc3ab]
- Updated dependencies [5c8e300]
- Updated dependencies [73a3d73]
- Updated dependencies [192c8d4]
- Updated dependencies [174d2dc]
- Updated dependencies [553dc09]
- Updated dependencies [b606900]
- Updated dependencies [eac918b]
- Updated dependencies [60a2a3b]
- Updated dependencies [3d830ce]
- Updated dependencies [622ce5c]
- Updated dependencies [904c681]
- Updated dependencies [a29c207]
- Updated dependencies [53906fd]
- Updated dependencies [b33bfce]
- Updated dependencies [bff6820]
- Updated dependencies [1926a01]
- Updated dependencies [d1a0a9b]
- Updated dependencies [9a846f9]
- Updated dependencies [b8656b2]
- Updated dependencies [df8f65d]
- Updated dependencies [bf97886]
- Updated dependencies [4c16afa]
- Updated dependencies [c5016f3]
- Updated dependencies [5dddcab]
- Updated dependencies [2e22b60]
- Updated dependencies [1711772]
- Updated dependencies [5f185cf]
- Updated dependencies [6c0ffad]
- Updated dependencies [be2bdfe]
- Updated dependencies [910e48c]
- Updated dependencies [5a3c617]
- Updated dependencies [ab725ed]
- Updated dependencies [1566eb9]
- Updated dependencies [e2a9fc9]
- Updated dependencies [622ce5c]
- Updated dependencies [6b0fa8a]
- Updated dependencies [aca6464]
- Updated dependencies [2f325a7]
- Updated dependencies [2ec9936]
- Updated dependencies [1596deb]
- Updated dependencies [4852863]
- Updated dependencies [48b15e2]
- Updated dependencies [19af685]
- Updated dependencies [ca5003a]
- Updated dependencies [36e9728]
- Updated dependencies [74097b7]
- Updated dependencies [e348298]
- Updated dependencies [fca1ef6]
- Updated dependencies [807627b]
- Updated dependencies [9fc597e]
- Updated dependencies [409e686]
- Updated dependencies [8cdf53b]
- Updated dependencies [94aa219]
- Updated dependencies [95793e7]
- Updated dependencies [be6893a]
- Updated dependencies [ba1cf99]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [243a007]
- Updated dependencies [3973fd7]
- Updated dependencies [c5c76dd]
- Updated dependencies [093b3c0]
- Updated dependencies [2a8d1e7]
- Updated dependencies [2cb98b8]
- Updated dependencies [b1129b8]
- Updated dependencies [aeebe62]
- Updated dependencies [138828c]
- Updated dependencies [b0bf962]
- Updated dependencies [0caef9f]
- Updated dependencies [0e5217a]
- Updated dependencies [566c85d]
- Updated dependencies [150089a]
- Updated dependencies [7615d58]
- Updated dependencies [b6a597a]
- Updated dependencies [3999f17]
- Updated dependencies [e883100]
- Updated dependencies [1d47ef7]
- Updated dependencies [03c775e]
- Updated dependencies [4c54a3b]
- Updated dependencies [8ecc416]
- Updated dependencies [77c9f68]
- Updated dependencies [1017c16]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [931ff94]
- Updated dependencies [4c36e2c]
- Updated dependencies [7e019d2]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [ab4415d]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [f41abaa]
- Updated dependencies [290a71a]
- Updated dependencies [1c7c242]
- Updated dependencies [36e6a79]
- Updated dependencies [eca0ef3]
- Updated dependencies [32db8cc]
- Updated dependencies [eca0ef3]
- Updated dependencies [6ed87e1]
- Updated dependencies [4ca3c1d]
- Updated dependencies [a848396]
- Updated dependencies [7aa7bf3]
- Updated dependencies [5f4f934]
- Updated dependencies [31fc236]
- Updated dependencies [00556e4]
- Updated dependencies [45edc9c]
- Updated dependencies [6ed87e1]
- Updated dependencies [64141b1]
- Updated dependencies [31ba52e]
- Updated dependencies [da59512]
- Updated dependencies [3da3bea]
- Updated dependencies [198ebe0]
- Updated dependencies [fe83c8b]
- Updated dependencies [3091697]
- Updated dependencies [3beaf1a]
- Updated dependencies [76886ea]
- Updated dependencies [b9c3143]
- Updated dependencies [5442e80]
- Updated dependencies [f904ab1]
- Updated dependencies [be88ae0]
- Updated dependencies [5702f86]
- Updated dependencies [6c51d35]
- Updated dependencies [e691582]
- Updated dependencies [57edf5b]
- Updated dependencies [3d212e7]
- Updated dependencies [db18382]
- Updated dependencies [f15ef23]
- Updated dependencies [4cfe641]
- Updated dependencies [2f2dfef]
- Updated dependencies [317c5a3]
- Updated dependencies [81851f3]
- Updated dependencies [ec7e787]
- Updated dependencies [c576765]
- Updated dependencies [d569941]
- Updated dependencies [2d08c65]
- Updated dependencies [d472122]
- Updated dependencies [34d2ed3]
- Updated dependencies [fea6083]
- Updated dependencies [f06631c]
- Updated dependencies [1405335]
- Updated dependencies [e28d547]
- Updated dependencies [e28d547]
- Updated dependencies [8fc6ed9]
- Updated dependencies [8d803e8]
- Updated dependencies [eb77a8e]
- Updated dependencies [aebfad7]
- Updated dependencies [1d86910]
- Updated dependencies [8d803e8]
- Updated dependencies [aacc0b5]
- Updated dependencies [8d803e8]
- Updated dependencies [34a3d4f]
- Updated dependencies [8d803e8]
- Updated dependencies [1d070db]
- Updated dependencies [919ef35]
- Updated dependencies [998efdf]
- Updated dependencies [4a25339]
- Updated dependencies [311eef2]
- Updated dependencies [3b20bd6]
- Updated dependencies [709cb48]
- Updated dependencies [2746743]
- Updated dependencies [91055b6]
- Updated dependencies [26341fa]
- Updated dependencies [cad98c3]
- Updated dependencies [cb7ad80]
- Updated dependencies [801204f]
- Updated dependencies [48ccdb1]
- Updated dependencies [e285ec7]
- Updated dependencies [61f2528]
- Updated dependencies [b7ea457]
- Updated dependencies [8b6bba6]
- Updated dependencies [8e3527b]
- Updated dependencies [a76c483]
- Updated dependencies [68701aa]
- Updated dependencies [f3369ab]
- Updated dependencies [8d7f1f8]
- Updated dependencies [3452541]
- Updated dependencies [f3369ab]
- Updated dependencies [a741c01]
- Updated dependencies [704c0c8]
- Updated dependencies [0afaadf]
- Updated dependencies [0ecdd5b]
- Updated dependencies [1cd9e8e]
- Updated dependencies [fafaa80]
- Updated dependencies [32311f6]
- Updated dependencies [1a4ceaf]
- Updated dependencies [a10bdb9]
- Updated dependencies [fafe457]
- Updated dependencies [865e971]
- Updated dependencies [44f995d]
- Updated dependencies [816388d]
- Updated dependencies [57af500]
- Updated dependencies [9f2af3d]
- Updated dependencies [f7788ac]
- Updated dependencies [18d337f]
- Updated dependencies [8b3fb93]
- Updated dependencies [f7416f9]
- Updated dependencies [616974e]
- Updated dependencies [be21bde]
- Updated dependencies [475f423]
- Updated dependencies [d225f9f]
- Updated dependencies [e55fc41]
- Updated dependencies [4bddb6a]
- Updated dependencies [8074684]
- Updated dependencies [a2f3c59]
- Updated dependencies [2709c5b]
- Updated dependencies [7abc027]
- Updated dependencies [3dd7277]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [ab9eae6]
- Updated dependencies [c135dc7]
- Updated dependencies [3b0d769]
- Updated dependencies [b940cc7]
- Updated dependencies [3d3edb8]
- Updated dependencies [7744250]
- Updated dependencies [d89a3d1]
- Updated dependencies [f7accd2]
- Updated dependencies [3d3edb8]
- Updated dependencies [a30fffd]
- Updated dependencies [e886470]
- Updated dependencies [e886470]
- Updated dependencies [d12920d]
- Updated dependencies [ec933af]
- Updated dependencies [b65b4ac]
- Updated dependencies [90a0780]
- Updated dependencies [ad5473e]
- Updated dependencies [fb4091b]
- Updated dependencies [fcdb1fd]
- Updated dependencies [dcbb85b]
- Updated dependencies [91016ed]
- Updated dependencies [32f8ebb]
- Updated dependencies [86f1d48]
- Updated dependencies [13673c3]
- Updated dependencies [b51140d]
- Updated dependencies [67e79b1]
- Updated dependencies [f99789c]
- Updated dependencies [1ddac59]
- Updated dependencies [ec6e979]
- Updated dependencies [37e0fec]
- Updated dependencies [b0115cb]
- Updated dependencies [d4a7cf3]
- Updated dependencies [13cd957]
- Updated dependencies [0c0ed8e]
- Updated dependencies [fb843a6]
- Updated dependencies [77d3208]
- Updated dependencies [7d1e130]
- Updated dependencies [583ef61]
- Updated dependencies [aab42f7]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [8c0bde8]
- Updated dependencies [de642c9]
- Updated dependencies [68bfe52]
- Updated dependencies [0e44845]
- Updated dependencies [9d663b9]
- Updated dependencies [26f8259]
- Updated dependencies [68efa74]
- Updated dependencies [f7e1f23]
- Updated dependencies [6286a4b]
- Updated dependencies [e96fec8]
- Updated dependencies [c1ae300]
- Updated dependencies [b9108ff]
- Updated dependencies [ee8b84b]
- Updated dependencies [d0d0d60]
- Updated dependencies [a54d1a2]
- Updated dependencies [4d7bb30]
- Updated dependencies [d0d0d60]
- Updated dependencies [d0d0d60]
- Updated dependencies [4e22380]
- Updated dependencies [a34b020]
- Updated dependencies [d978050]
- Updated dependencies [b609d5d]
- Updated dependencies [c31eb8e]
- Updated dependencies [e4dd209]
- Updated dependencies [c7bc205]
- Updated dependencies [94ae89b]
- Updated dependencies [d29661c]
- Updated dependencies [053cdee]
- Updated dependencies [15acb02]
- Updated dependencies [a6fed08]
- Updated dependencies [9137c07]
- Updated dependencies [42ae311]
- Updated dependencies [ce5f910]
- Updated dependencies [ce5f910]
- Updated dependencies [ce5f910]
- Updated dependencies [e963b0c]
- Updated dependencies [e963b0c]
- Updated dependencies [a785cf3]
- Updated dependencies [446e7e6]
- Updated dependencies [1df1630]
- Updated dependencies [f899a26]
- Updated dependencies [6911948]
- Updated dependencies [17bbaae]
- Updated dependencies [099ab7e]
- Updated dependencies [469e3a3]
- Updated dependencies [c198fa3]
- Updated dependencies [f4d11b1]
- Updated dependencies [afcf645]
- Updated dependencies [9aaf6f1]
- Updated dependencies [9084747]
- Updated dependencies [124b74f]
- Updated dependencies [ec06b8f]
- Updated dependencies [23c8ec1]
- Updated dependencies [bb4ac34]
- Updated dependencies [9c1e57d]
- Updated dependencies [5afd9f5]
- Updated dependencies [2940eb6]
- Updated dependencies [992f2d2]
- Updated dependencies [19a98fb]
- Updated dependencies [53c287a]
- Updated dependencies [c621102]
- Updated dependencies [cf127d0]
- Updated dependencies [69fa8c3]
- Updated dependencies [4ac64a9]
- Updated dependencies [cb68c26]
- Updated dependencies [1895b55]
- Updated dependencies [952535f]
- Updated dependencies [64fb647]
- Updated dependencies [2abc4f5]
- Updated dependencies [1cefbdf]
- Updated dependencies [19a98fb]
- Updated dependencies [fbea1a2]
- Updated dependencies [07dd131]
- Updated dependencies [a08eeca]
- Updated dependencies [cdaaec6]
- Updated dependencies [10fe9de]
- Updated dependencies [3810607]
- Updated dependencies [6027e56]
- Updated dependencies [1a2cc9c]
- Updated dependencies [16985b5]
- Updated dependencies [cf127d0]
- Updated dependencies [3b77168]
- Updated dependencies [0270500]
- Updated dependencies [ab77675]
- Updated dependencies [7e2494d]
- Updated dependencies [45072c1]
- Updated dependencies [95f2eb3]
- Updated dependencies [caef83f]
- Updated dependencies [4400749]
- Updated dependencies [2c91d39]
- Updated dependencies [9913899]
- Updated dependencies [8530e0c]
- Updated dependencies [f6cae4a]
- Updated dependencies [c5c9bdc]
- Updated dependencies [afda321]
- Updated dependencies [82ba60f]
- Updated dependencies [2b3f812]
- Updated dependencies [29c5220]
- Updated dependencies [e524a09]
- Updated dependencies [34be5e9]
- Updated dependencies [5dd4229]
- Updated dependencies [895c6dd]
- Updated dependencies [a340f60]
- Updated dependencies [e4485a2]
- Updated dependencies [0eeb9b0]
- Updated dependencies [e181664]
- Updated dependencies [82c4a6e]
- Updated dependencies [ac85b8a]
- Updated dependencies [a54361b]
- Updated dependencies [e76b71b]
- Updated dependencies [c07b4e9]
- Updated dependencies [3f8aed5]
- Updated dependencies [a08986f]
- Updated dependencies [4e1c6f3]
- Updated dependencies [c1d5103]
- Updated dependencies [e089488]
- Updated dependencies [ce5f910]
- Updated dependencies [0a4a1a1]
- Updated dependencies [7e81d45]
- Updated dependencies [8322259]
- Updated dependencies [d118a8a]
- Updated dependencies [673a617]
- Updated dependencies [c337e60]
- Updated dependencies [a70e847]
- Updated dependencies [4437a2d]
- Updated dependencies [8c917fd]
- Updated dependencies [8466b4a]
- Updated dependencies [67ef941]
- Updated dependencies [5ef9eca]
- Updated dependencies [7b31e09]
- Updated dependencies [ddaddc9]
- Updated dependencies [c429751]
- Updated dependencies [2024225]
- Updated dependencies [9df77fc]
- Updated dependencies [c51f7f7]
- Updated dependencies [6797283]
- Updated dependencies [59b4d0f]
- Updated dependencies [b44d7f2]
- Updated dependencies [7dfbc56]
- Updated dependencies [ce5f910]
- Updated dependencies [3687f34]
- Updated dependencies [22596db]
- Updated dependencies [9124dc7]
- Updated dependencies [ce62c9f]
- Updated dependencies [9324515]
- Updated dependencies [8ddae34]
- Updated dependencies [4526714]
- Updated dependencies [47d6c8d]
- Updated dependencies [762e90f]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [bfa4453]
- Updated dependencies [a821104]
- Updated dependencies [eff7169]
- Updated dependencies [1ca7274]
- Updated dependencies [eff7169]
- Updated dependencies [914c624]
- Updated dependencies [eccecda]
- Updated dependencies [7a2a159]
- Updated dependencies [7d7a4c0]
- Updated dependencies [bd3d0c5]
- Updated dependencies [ec78172]
- Updated dependencies [e1de3bb]
- Updated dependencies [373be76]
- Updated dependencies [ed6db69]
- Updated dependencies [2d1d69c]
- Updated dependencies [34034be]
- Updated dependencies [0732adb]
- Updated dependencies [7636f69]
- Updated dependencies [fdf9bf0]
- Updated dependencies [04493d2]
- Updated dependencies [8c64aa9]
- Updated dependencies [6314f2e]
- Updated dependencies [2afbe49]
- Updated dependencies [d94359d]
- Updated dependencies [d653ba1]
- Updated dependencies [e1ae5cc]
- Updated dependencies [451ae80]
- Updated dependencies [196a677]
- Updated dependencies [196a677]
- Updated dependencies [6415095]
- Updated dependencies [0de5903]
- Updated dependencies [68af064]
- Updated dependencies [81a83a1]
- Updated dependencies [fb38dfd]
- Updated dependencies [52c02bc]
- Updated dependencies [28e3e6b]
- Updated dependencies [c230d03]
- Updated dependencies [6259627]
- Updated dependencies [b2da06e]
- Updated dependencies [78020c6]
- Updated dependencies [62aa163]
- Updated dependencies [1a8174d]
- Updated dependencies [65cc38f]
- Updated dependencies [e60bdc2]
- Updated dependencies [ca583f3]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [67428c7]
- Updated dependencies [db569e8]
- Updated dependencies [a2205cb]
- Updated dependencies [2869b03]
- Updated dependencies [9c7cbf0]
- Updated dependencies [498a0aa]
- Updated dependencies [3687f34]
- Updated dependencies [efb56ef]
- Updated dependencies [18ad12d]
- Updated dependencies [215a7b5]
- Updated dependencies [58be1d6]
- Updated dependencies [b680c01]
- Updated dependencies [df35735]
- Updated dependencies [7e97135]
- Updated dependencies [0a1ec83]
- Updated dependencies [1200ec0]
- Updated dependencies [d0611f4]
- Updated dependencies [80c9491]
- Updated dependencies [96c2df2]
- Updated dependencies [2d9b391]
- Updated dependencies [51b313b]
- Updated dependencies [cf9af86]
- Updated dependencies [2a184a7]
- Updated dependencies [4531393]
- Updated dependencies [2c15b71]
- Updated dependencies [65e2fd0]
- Updated dependencies [02614ac]
- Updated dependencies [48a52dd]
- Updated dependencies [fba4895]
- Updated dependencies [f9d1cf2]
- Updated dependencies [3d1009d]
- Updated dependencies [60baef2]
- Updated dependencies [f5de4b6]
- Updated dependencies [468da7c]
- Updated dependencies [aeff3af]
- Updated dependencies [4d081c6]
- Updated dependencies [19c6df6]
- Updated dependencies [f1362e2]
- Updated dependencies [0e88d3b]
- Updated dependencies [12579ce]
- Updated dependencies [889ebc8]
- Updated dependencies [f1362e2]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [5b9392c]
- Updated dependencies [e7ed81c]
- Updated dependencies [83c3026]
- Updated dependencies [22807a1]
- Updated dependencies [5b5bb70]
- Updated dependencies [2b71b1a]
- Updated dependencies [eeaebeb]
- Updated dependencies [b841367]
- Updated dependencies [b97f636]
- Updated dependencies [476e28f]
- Updated dependencies [2bdceae]
- Updated dependencies [5ba1220]
- Updated dependencies [595b4b3]
- Updated dependencies [9c8b2c8]
- Updated dependencies [7fa88c9]
- Updated dependencies [8e274b8]
- Updated dependencies [cd96528]
- Updated dependencies [01ab777]
- Updated dependencies [300a74a]
- Updated dependencies [52b5884]
- Updated dependencies [300a74a]
- Updated dependencies [e7bde2f]
- Updated dependencies [d35ead7]
- Updated dependencies [324c853]
- Updated dependencies [4a3f65d]
- Updated dependencies [c179bb1]
- Updated dependencies [18b4be3]
- Updated dependencies [f54d558]
- Updated dependencies [1d6346d]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [36d71f0]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [50fa287]
- Updated dependencies [c2ec2a0]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [8c17d53]
- Updated dependencies [36d62f8]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [8224a4a]
- Updated dependencies [c9842f1]
- Updated dependencies [39f28e8]
- Updated dependencies [c8cc1da]
- Updated dependencies [5db16af]
- Updated dependencies [ef771f1]
- Updated dependencies [e8d03ed]
- Updated dependencies [91ed314]
- Updated dependencies [ec36391]
- Updated dependencies [100f041]
- Updated dependencies [3fefd5a]
- Updated dependencies [100f041]
- Updated dependencies [ec36391]
- Updated dependencies [b9b9dfb]
- Updated dependencies [60e0445]
- Updated dependencies [2de1f8c]
- Updated dependencies [68af064]
- Updated dependencies [69ce6a3]
- Updated dependencies [a2a53ee]
- Updated dependencies [9ce386e]
- Updated dependencies [28c0879]
- Updated dependencies [2de1f8c]
- Updated dependencies [a6b68f2]
- Updated dependencies [a50281b]
- Updated dependencies [5a55c53]
- Updated dependencies [b45faba]
- Updated dependencies [43aa673]
- Updated dependencies [d037e05]
- Updated dependencies [0472055]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [0750caf]
- Updated dependencies [55a7833]
- Updated dependencies [5403fec]
- Updated dependencies [aaeefb2]
- Updated dependencies [0760628]
- Updated dependencies [7e6c9d3]
- Updated dependencies [b2ac409]
- Updated dependencies [423212d]
- Updated dependencies [9907122]
- Updated dependencies [eba19a9]
- Updated dependencies [7a89e7c]
- Updated dependencies [8466b4a]
- Updated dependencies [ec447bb]
- Updated dependencies [c91fc30]
- Updated dependencies [72f5778]
- Updated dependencies [d0e93de]
- Updated dependencies [5cb0c37]
- Updated dependencies [bc2c543]
- Updated dependencies [816f139]
- Updated dependencies [c38fe9f]
- Updated dependencies [b3a99c5]
- Updated dependencies [d8b9fbd]
- Updated dependencies [93e54b8]
- Updated dependencies [31cc3ed]
- Updated dependencies [559832b]
- Updated dependencies [7a89d33]
- Updated dependencies [9a0f9f5]
- Updated dependencies [f00693b]
- Updated dependencies [7032e87]
- Updated dependencies [da7f28d]
- Updated dependencies [5fe275b]
- Updated dependencies [b6f79b9]
- Updated dependencies [448936c]
- Updated dependencies [a7138a3]
- Updated dependencies [9c64ba1]
- Updated dependencies [6a16ff7]
- Updated dependencies [28cf904]
- Updated dependencies [6f60f27]
- Updated dependencies [ceafadf]
- Updated dependencies [b859989]
- Updated dependencies [1d4c591]
- Updated dependencies [22ae261]
- Updated dependencies [e0442f9]
- Updated dependencies [8199441]
- Updated dependencies [7043d95]
- Updated dependencies [dcb8e73]
- Updated dependencies [f7f83ed]
- Updated dependencies [83c813c]
- Updated dependencies [2047256]
- Updated dependencies [e315ad7]
- Updated dependencies [d05fc2e]
- Updated dependencies [6cc9adf]
- Updated dependencies [5b37029]
- Updated dependencies [59d65b8]
- Updated dependencies [6b22a97]
- Updated dependencies [e7c1475]
- Updated dependencies [4020ef0]
- Updated dependencies [98f566f]
- Updated dependencies [e78bc09]
- Updated dependencies [2f41a72]
- Updated dependencies [e245e8c]
- Updated dependencies [d7c9dcd]
- Updated dependencies [88f93fa]
- Updated dependencies [69c09b7]
- Updated dependencies [02a2376]
- Updated dependencies [104d5e9]
- Updated dependencies [5b1f4b4]
- Updated dependencies [dbc4b2e]
- Updated dependencies [80fcc86]
- Updated dependencies [ae5848d]
- Updated dependencies [b5c0034]
- Updated dependencies [78f5094]
- Updated dependencies [4767214]
- Updated dependencies [2e40a39]
- Updated dependencies [42781b6]
- Updated dependencies [5fc12ae]
- Updated dependencies [bad773c]
- Updated dependencies [0dbfda2]
- Updated dependencies [1bee2a8]
- Updated dependencies [e74e060]
- Updated dependencies [ebff051]
- Updated dependencies [724529e]
- Updated dependencies [ee76792]
- Updated dependencies [528eb65]
- Updated dependencies [459917e]
- Updated dependencies [fcdd932]
- Updated dependencies [133c8ae]
- Updated dependencies [a6f504a]
- Updated dependencies [f75201f]
- Updated dependencies [b13b028]
- Updated dependencies [4b6cde3]
- Updated dependencies [24c5451]
- Updated dependencies [2ed7a07]
- Updated dependencies [cc51145]
- Updated dependencies [3276981]
- Updated dependencies [4a7de56]
- Updated dependencies [d385601]
- Updated dependencies [9eb82d9]
- Updated dependencies [b7d8fc7]
- Updated dependencies [0f21cb0]
- Updated dependencies [9115d35]
- Updated dependencies [6e1ed1e]
- Updated dependencies [12602ac]
- Updated dependencies [99e248e]
- Updated dependencies [25a9317]
- Updated dependencies [47357a4]
- Updated dependencies [084e5d4]
- Updated dependencies [b5d0371]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [6c93143]
- Updated dependencies [b779df7]
- Updated dependencies [1191132]
- Updated dependencies [cc32dcd]
- Updated dependencies [7d31830]
- Updated dependencies [f16d8f5]
- Updated dependencies [cdc4940]
- Updated dependencies [1191132]
- Updated dependencies [910e1df]
- Updated dependencies [1191132]
- Updated dependencies [6c93143]
- Updated dependencies [1191132]
- Updated dependencies [8e20368]
- Updated dependencies [a341702]
- Updated dependencies [4e31b07]
- Updated dependencies [db7d8b3]
- Updated dependencies [e2e1f08]
- Updated dependencies [b3ea49b]
- Updated dependencies [7b1cc95]
- Updated dependencies [da80f9c]
- Updated dependencies [1202cc6]
- Updated dependencies [81cd8a4]
- Updated dependencies [cc40cf2]
- Updated dependencies [6c93143]
- Updated dependencies [e542335]
- Updated dependencies [2bae56a]
- Updated dependencies [f36b246]
- Updated dependencies [6c93143]
- Updated dependencies [9447ff0]
- Updated dependencies [83f84a2]
- Updated dependencies [78abb06]
- Updated dependencies [9917583]
- Updated dependencies [ff28f05]
- Updated dependencies [e337b45]
- Updated dependencies [58028ea]
- Updated dependencies [96829bd]
- Updated dependencies [956f3fa]
- Updated dependencies [d5336a6]
- Updated dependencies [c8e6c24]
- Updated dependencies [4fb88ff]
- Updated dependencies [e744e61]
- Updated dependencies [baeddbd]
- Updated dependencies [f2b7a6a]
- Updated dependencies [4be4131]
- Updated dependencies [3079ea4]
- Updated dependencies [8a58dcd]
- Updated dependencies [75cb1f5]
- Updated dependencies [e47d83a]
- Updated dependencies [21ec5dc]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [fead99f]
- Updated dependencies [a463da7]
- Updated dependencies [e212dfd]
- Updated dependencies [c165f68]
- Updated dependencies [de3542d]
- Updated dependencies [f4f4040]
- Updated dependencies [1eae5ad]
- Updated dependencies [a7d6443]
- Updated dependencies [8c64aa9]
- Updated dependencies [9813e6b]
- Updated dependencies [5bd5b97]
- Updated dependencies [e9d6588]
- Updated dependencies [92dcc39]
- Updated dependencies [3b0f654]
- Updated dependencies [b37ce1a]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [1ae6367]
- Updated dependencies [fae727c]
- Updated dependencies [69785dc]
- Updated dependencies [a29c207]
- Updated dependencies [b8a10b7]
- Updated dependencies [7a1afa6]
- Updated dependencies [4ba7425]
- Updated dependencies [690cade]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [b09b4ad]
- Updated dependencies [0ae884f]
- Updated dependencies [fedd01b]
- Updated dependencies [5fbb30f]
- Updated dependencies [68fc045]
- Updated dependencies [1d250da]
- Updated dependencies [1a5f5de]
- Updated dependencies [a42186a]
- Updated dependencies [2ff43ac]
- Updated dependencies [63de226]
- Updated dependencies [7aacd24]
- Updated dependencies [14ed520]
- Updated dependencies [2585044]
- Updated dependencies [d9988e1]
- Updated dependencies [99abd16]
- Updated dependencies [dc4bf36]
- Updated dependencies [985a9d3]
- Updated dependencies [83dcc78]
- Updated dependencies [d8bbd06]
- Updated dependencies [3c96ddd]
- Updated dependencies [cf09749]
- Updated dependencies [9d6c510]
- Updated dependencies [32fa845]
- Updated dependencies [b0312b4]
- Updated dependencies [487eea7]
- Updated dependencies [3bb708c]
- Updated dependencies [7bbfee4]
- Updated dependencies [9907122]
- Updated dependencies [9f7c1e9]
- Updated dependencies [4cae1e4]
- Updated dependencies [dd17172]
- Updated dependencies [e0c9d1d]
- Updated dependencies [5bafe8a]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [93288d6]
- Updated dependencies [6e41119]
- Updated dependencies [68fc045]
- Updated dependencies [5df1c40]
- Updated dependencies [03ee301]
- Updated dependencies [d275861]
- Updated dependencies [2650658]
- Updated dependencies [188ddea]
- Updated dependencies [e9cc383]
- Updated dependencies [54619ab]
- Updated dependencies [9cdfd0b]
- Updated dependencies [22eea53]
- Updated dependencies [51c4e41]
- Updated dependencies [7a49c76]
- Updated dependencies [2b6af27]
- Updated dependencies [ef684e9]
- Updated dependencies [2b6af27]
- Updated dependencies [5b1150d]
- Updated dependencies [4e03d7c]
- Updated dependencies [2663bcf]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [7b55df5]
- Updated dependencies [a2dc5d1]
- Updated dependencies [d5d3e3f]
- Updated dependencies [121acbe]
- Updated dependencies [4177e96]
- Updated dependencies [8004e60]
- Updated dependencies [5a2097d]
- Updated dependencies [7c7d350]
- Updated dependencies [dd9359b]
- Updated dependencies [769f807]
- Updated dependencies [2996c33]
- Updated dependencies [47cccb4]
- Updated dependencies [8004e60]
- Updated dependencies [a76a632]
- Updated dependencies [69fd765]
- Updated dependencies [4009610]
- Updated dependencies [a300dc5]
- Updated dependencies [dbba793]
- Updated dependencies [085fca5]
- Updated dependencies [7ed9659]
- Updated dependencies [fe31692]
- Updated dependencies [1769baa]
- Updated dependencies [df80a47]
- Updated dependencies [605e816]
- Updated dependencies [242590b]
- Updated dependencies [5eeed64]
- Updated dependencies [2273217]
- Updated dependencies [2ec7846]
- Updated dependencies [7e7be98]
- Updated dependencies [c3231e3]
- Updated dependencies [f1a31e9]
- Updated dependencies [a725bbc]
- Updated dependencies [f46b9a1]
- Updated dependencies [882a157]
- Updated dependencies [ce2eb22]
- Updated dependencies [cee0202]
- Updated dependencies [1a3c3ab]
- Updated dependencies [a4dbbae]
- Updated dependencies [73dc93e]
- Updated dependencies [eb6aab2]
- Updated dependencies [90cce4a]
- Updated dependencies [0bd315e]
- Updated dependencies [caf119c]
- Updated dependencies [55053f9]
- Updated dependencies [99b792a]
- Updated dependencies [4d8fde3]
- Updated dependencies [bf9bc92]
- Updated dependencies [1c68158]
- Updated dependencies [886559a]
- Updated dependencies [faed744]
- Updated dependencies [897383e]
- Updated dependencies [b6a597a]
- Updated dependencies [967f70e]
- Updated dependencies [25aa636]
- Updated dependencies [4f8e84b]
- Updated dependencies [2a9686c]
- Updated dependencies [3999f17]
- Updated dependencies [c926fcc]
- Updated dependencies [7545bdd]
- Updated dependencies [dfb93af]
- Updated dependencies [828e4a8]
- Updated dependencies [e5a32c3]
- Updated dependencies [60129bf]
- Updated dependencies [1fd1e33]
- Updated dependencies [300a5dd]
- Updated dependencies [3e18794]
- Updated dependencies [3bec5a3]
- Updated dependencies [c78ef51]
- Updated dependencies [bb8349d]
- Updated dependencies [4645640]
- Updated dependencies [6baef1e]
- Updated dependencies [e587dbb]
- Updated dependencies [f158d03]
- Updated dependencies [3540ff5]
- Updated dependencies [d839555]
- Updated dependencies [6de0b1b]
- Updated dependencies [7615d58]
- Updated dependencies [8e5121b]
- Updated dependencies [9e36002]
- Updated dependencies [730f8d6]
- Updated dependencies [eb3b256]
- Updated dependencies [81cc6ec]
- Updated dependencies [3ac5327]
- Updated dependencies [a725bbc]
- Updated dependencies [d723079]
- Updated dependencies [90ebe52]
- Updated dependencies [b30de45]
- Updated dependencies [859db6c]
- Updated dependencies [2083702]
- Updated dependencies [42c4272]
- Updated dependencies [97bb8dc]
- Updated dependencies [cfdcc27]
- Updated dependencies [3a87847]
- Updated dependencies [b51c044]
- Updated dependencies [0dc563f]
- Updated dependencies [9233f02]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [8b78157]
- Updated dependencies [018275c]
- Updated dependencies [34fdea2]
- Updated dependencies [29ef58f]
- Updated dependencies [7117895]
- Updated dependencies [0ad94fe]
- Updated dependencies [23a3383]
- Updated dependencies [e2c6710]
- Updated dependencies [9aeda6d]
- Updated dependencies [552796b]
- Updated dependencies [95700c5]
- Updated dependencies [82e446b]
- Updated dependencies [0975428]
- Updated dependencies [2d9b391]
- Updated dependencies [08d52d7]
- Updated dependencies [00f104d]
- Updated dependencies [2258027]
- Updated dependencies [c9d70b1]
- Updated dependencies [8294bbe]
- Updated dependencies [c904e59]
- Updated dependencies [cdff2ea]
- Updated dependencies [1cd384a]
- Updated dependencies [ebee34a]
- Updated dependencies [19d68d6]
- Updated dependencies [5e4004f]
- Updated dependencies [bdba010]
- Updated dependencies [bdba010]
- Updated dependencies [bdba010]
- Updated dependencies [53380f1]
- Updated dependencies [75fc08a]
- Updated dependencies [6cdac59]
- Updated dependencies [f7cd8c2]
- Updated dependencies [7d3da7f]
- Updated dependencies [2275081]
- Updated dependencies [5dfb000]
- Updated dependencies [3948fd9]
- Updated dependencies [e9f920e]
- Updated dependencies [242d89d]
- Updated dependencies [25dedaf]
- Updated dependencies [d0600f9]
- Updated dependencies [91016ed]
- Updated dependencies [3de55fc]
- Updated dependencies [1a2af10]
- Updated dependencies [b39769d]
- Updated dependencies [b39769d]
- Updated dependencies [ddbbc6c]
- Updated dependencies [5a449cb]
- Updated dependencies [cc9177b]
- Updated dependencies [1496de1]
- Updated dependencies [53a50e8]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [b9cbcfa]
- Updated dependencies [aa97377]
- Updated dependencies [9e33ab3]
- Updated dependencies [435e9be]
- Updated dependencies [15abc73]
- Updated dependencies [a36eacb]
- Updated dependencies [f3580d5]
- Updated dependencies [635fab5]
- Updated dependencies [29a43e4]
- Updated dependencies [f3580d5]
- Updated dependencies [435e9be]
- Updated dependencies [6315c8e]
- Updated dependencies [db8719d]
- Updated dependencies [316d2db]
- Updated dependencies [316d2db]
- Updated dependencies [9cda601]
- Updated dependencies [890a9ce]
- Updated dependencies [6386aa4]
- Updated dependencies [7f54f70]
- Updated dependencies [dc5b60e]
- Updated dependencies [2b3945f]
- Updated dependencies [b3ef6e6]
- Updated dependencies [5af3ebd]
- Updated dependencies [2354abf]
- Updated dependencies [6138ebb]
- Updated dependencies [1691d92]
- Updated dependencies [2e15f9e]
- Updated dependencies [4e41816]
- Updated dependencies [c89cf17]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [81c3e8c]
- Updated dependencies [ecbdeae]
- Updated dependencies [81c3e8c]
- Updated dependencies [b786ceb]
- Updated dependencies [f23162a]
- Updated dependencies [a94c7c6]
- Updated dependencies [b16f1ac]
- Updated dependencies [721708a]
- Updated dependencies [fb4ded0]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [1a16594]
- Updated dependencies [60352f4]
- Updated dependencies [83fa4ca]
- Updated dependencies [6c45542]
- Updated dependencies [cdfa316]
- Updated dependencies [a12cd65]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [594d3ea]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [4ea81e1]
- Updated dependencies [54d4d2c]
- Updated dependencies [8d37c7e]
- Updated dependencies [e83408c]
- Updated dependencies [3dfd686]
- Updated dependencies [b97115d]
- Updated dependencies [3d12306]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [52c1d0b]
- Updated dependencies [ce4abcc]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [9c47bb6]
- Updated dependencies [1e8ec00]
- Updated dependencies [723caa5]
- Updated dependencies [1e8ec00]
- Updated dependencies [d660274]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [d4df8c5]
- Updated dependencies [af5107d]
- Updated dependencies [cb82759]
- Updated dependencies [cb8e106]
- Updated dependencies [e8c3fb6]
- Updated dependencies [bdb82d1]
- Updated dependencies [c776ca6]
- Updated dependencies [ff76640]
- Updated dependencies [0fa9e19]
- Updated dependencies [c1cbb7b]
- Updated dependencies [17eda31]
- Updated dependencies [7b6884b]
- Updated dependencies [ebf5c71]
- Updated dependencies [23f84e7]
- Updated dependencies [f8ddac2]
- Updated dependencies [c0691a3]
- Updated dependencies [f8aacd4]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [210db8e]
- Updated dependencies [6c7fb1c]
- Updated dependencies [346fd10]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [92f7d3a]
- Updated dependencies [cf4e445]
- Updated dependencies [b16a0cd]
- Updated dependencies [63084a6]
- Updated dependencies [8a87d65]
- Updated dependencies [71368f9]
- Updated dependencies [b33dbce]
- Updated dependencies [86017db]
- Updated dependencies [7002258]
- Updated dependencies [f19d22b]
- Updated dependencies [cc55030]
- Updated dependencies [9af578f]
- Updated dependencies [9184474]
- Updated dependencies [509d1d6]
- Updated dependencies [8d4393f]
- Updated dependencies [a9a2cd3]
- Updated dependencies [a4ef8eb]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [313f45a]
- Updated dependencies [b2ba0ee]
- Updated dependencies [1e51dbb]
- Updated dependencies [7ae21b5]
- Updated dependencies [16e3812]
- Updated dependencies [59120df]
- Updated dependencies [2dba446]
- Updated dependencies [cfa025c]
- Updated dependencies [d5643e3]
- Updated dependencies [1c66079]
- Updated dependencies [7d3a7bf]
- Updated dependencies [57244e6]
- Updated dependencies [6a8bf22]
- Updated dependencies [1923001]
- Updated dependencies [1923001]
- Updated dependencies [2f81750]
- Updated dependencies [3359e58]
- Updated dependencies [249a148]
- Updated dependencies [072f983]
- Updated dependencies [00bf9b5]
- Updated dependencies [dd3303c]
- Updated dependencies [25a46dc]
- Updated dependencies [df04456]
- Updated dependencies [eae7b12]
- Updated dependencies [2ccfd32]
- Updated dependencies [2f325a7]
- Updated dependencies [ed88b25]
- Updated dependencies [5cac98d]
- Updated dependencies [c099842]
- Updated dependencies [a886338]
- Updated dependencies [bd9031a]
- Updated dependencies [16aac98]
- Updated dependencies [51883bb]
- Updated dependencies [0964a9a]
- Updated dependencies [a7c6a16]
- Updated dependencies [cbf2cea]
- Updated dependencies [ca70627]
- Updated dependencies [d13346b]
- Updated dependencies [ca1cbbe]
- Updated dependencies [49c1546]
- Updated dependencies [8998d27]
- Updated dependencies [9d5e972]
- Updated dependencies [97b653e]
- Updated dependencies [74ae825]
- Updated dependencies [e5b3269]
- Updated dependencies [7048ab1]
- Updated dependencies [a25a05a]
- Updated dependencies [8ca2291]
- Updated dependencies [f1f004f]
- Updated dependencies [6af78f6]
- Updated dependencies [f8b1d7b]
- Updated dependencies [e235c84]
- Updated dependencies [b06fdfc]
- Updated dependencies [00fbf22]
- Updated dependencies [ea6f336]
- Updated dependencies [9a45efd]
- Updated dependencies [9a45efd]
- Updated dependencies [285a442]
- Updated dependencies [843bb4b]
- Updated dependencies [ff7b223]
- Updated dependencies [3dea34a]
- Updated dependencies [0d2269e]
- Updated dependencies [9e0b94f]
- Updated dependencies [f21dbe6]
- Updated dependencies [2b78a4b]
- Updated dependencies [5c1c3f4]
- Updated dependencies [4433e94]
- Updated dependencies [bd59dbb]
- Updated dependencies [d42e9f0]
- Updated dependencies [bc64106]
- Updated dependencies [4abc936]
- Updated dependencies [f13efec]
- Updated dependencies [0b702b8]
- Updated dependencies [86414ed]
- Updated dependencies [4f89023]
- Updated dependencies [db2adbc]
- Updated dependencies [4f89023]
- Updated dependencies [bc06e45]
- Updated dependencies [ea11f0b]
- Updated dependencies [70a1ae2]
- Updated dependencies [28b6eb5]
- Updated dependencies [a1eac9f]
- Updated dependencies [694ac17]
- Updated dependencies [d9af553]
- Updated dependencies [e940c02]
- Updated dependencies [b23f478]
- Updated dependencies [43629cb]
- Updated dependencies [db97309]
- Updated dependencies [cbba529]
- Updated dependencies [2174c29]
- Updated dependencies [225cfbf]
- Updated dependencies [ee076bd]
- Updated dependencies [0432a52]
- Updated dependencies [850ce49]
- Updated dependencies [673dcae]
- Updated dependencies [cab569a]
- Updated dependencies [af90ba5]
- Updated dependencies [ff00315]
- Updated dependencies [ff00315]
- Updated dependencies [7a6b3ce]
- Updated dependencies [f5254e5]
- Updated dependencies [528524c]
- Updated dependencies [4ebdd0d]
- Updated dependencies [4c02675]
- Updated dependencies [633c77e]
- Updated dependencies [dcc9250]
- Updated dependencies [c9d5f5e]
- Updated dependencies [9e88eaa]
- Updated dependencies [a772949]
- Updated dependencies [cc04449]
- Updated dependencies [dd212d4]
- Updated dependencies [533a900]
- Updated dependencies [722ff42]
- Updated dependencies [7d1f53f]
- Updated dependencies [3696304]
- Updated dependencies [b06956f]
- Updated dependencies [b4c048d]
- Updated dependencies [ce51647]
- Updated dependencies [f14878b]
- Updated dependencies [3fb14d0]
- Updated dependencies [83f4c5f]
- Updated dependencies [e61ff3b]
- Updated dependencies [6875aca]
- Updated dependencies [53b1980]
- Updated dependencies [4242966]
- Updated dependencies [b23f478]
- Updated dependencies [62245d1]
- Updated dependencies [d82f505]
- Updated dependencies [512efbc]
- Updated dependencies [de5271d]
- Updated dependencies [8b1ee82]
- Updated dependencies [9bd4e3d]
- Updated dependencies [1a612ae]
- Updated dependencies [d076d54]
- Updated dependencies [d076d54]
- Updated dependencies [de981cb]
- Updated dependencies [d076d54]
- Updated dependencies [d41c4c1]
- Updated dependencies [2f5bc56]
- Updated dependencies [de981cb]
- Updated dependencies [b40c307]
- Updated dependencies [895c6dd]
- Updated dependencies [17fd22d]
- Updated dependencies [30f662d]
- Updated dependencies [7a181ff]
- Updated dependencies [fb239e0]
- Updated dependencies [51f9995]
- Updated dependencies [35d7c1c]
- Updated dependencies [207ec06]
- Updated dependencies [b89f426]
- Updated dependencies [efbbdf7]
- Updated dependencies [08dd3f3]
- Updated dependencies [f34752c]
- Updated dependencies [f7848eb]
- Updated dependencies [9672d52]
- Updated dependencies [5a3e6ef]
- Updated dependencies [6322a0c]
- Updated dependencies [c2dc6d4]
- Updated dependencies [2545710]
- Updated dependencies [4a6b3b4]
- Updated dependencies [e5f2a45]
- Updated dependencies [5efd718]
- Updated dependencies [19bb9c4]
- Updated dependencies [1c35337]
- Updated dependencies [0a25ca3]
- Updated dependencies [0147fce]
- Updated dependencies [713195b]
- Updated dependencies [e0468ef]
- Updated dependencies [f45b6f9]
- Updated dependencies [97715e0]
- Updated dependencies [185de64]
- Updated dependencies [c4f4109]
- Updated dependencies [fead99f]
- Updated dependencies [46b4145]
- Updated dependencies [bd2dfdf]
- Updated dependencies [d855ae4]
- Updated dependencies [56938f0]
- Updated dependencies [c07152d]
- Updated dependencies [ad9fca4]
- Updated dependencies [e635102]
- Updated dependencies [464df0c]
- Updated dependencies [e548826]
- Updated dependencies [38ce07b]
- Updated dependencies [988954a]
- Updated dependencies [5c8c2d8]
- Updated dependencies [d1a1db8]
- Updated dependencies [a65b5de]
- Updated dependencies [1672e93]
- Updated dependencies [d79ba2f]
- Updated dependencies [3a50c17]
- Updated dependencies [8c42317]
- Updated dependencies [bcfcf1a]
- Updated dependencies [d0474b9]
- Updated dependencies [ee75f77]
- Updated dependencies [7eaeb27]
- Updated dependencies [c0e22dc]
- Updated dependencies [20ed1ed]
- Updated dependencies [32918d6]
- Updated dependencies [457fe08]
- Updated dependencies [37611c6]
- Updated dependencies [fec653d]
- Updated dependencies [9dda4e6]
- Updated dependencies [224b810]
- Updated dependencies [b82ed10]
- Updated dependencies [77b1cb6]
- Updated dependencies [ba69d7a]
- Updated dependencies [aa23550]
- Updated dependencies [3879545]
- Updated dependencies [c50e6dd]
- Updated dependencies [b7c23ea]
- Updated dependencies [ceab712]
- Updated dependencies [fd6d58a]
- Updated dependencies [7f9ec2e]
- Updated dependencies [578bcc3]
- Updated dependencies [f9750c5]
- Updated dependencies [a0073bc]
- Updated dependencies [05cd613]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [f5039b4]
- Updated dependencies [88864a2]
- Updated dependencies [3affb43]
- Updated dependencies [068921e]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [aad3042]
- Updated dependencies [cb1d041]
- Updated dependencies [f8191a3]
- Updated dependencies [ed60de1]
- Updated dependencies [ed60de1]
- Updated dependencies [19d0920]
- Updated dependencies [fc85057]
- Updated dependencies [89127ff]
- Updated dependencies [df85dec]
- Updated dependencies [994cefd]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [da9ed90]
- Updated dependencies [c8a7baf]
- Updated dependencies [aeb8e1e]
- Updated dependencies [3f0054d]
- Updated dependencies [3629c68]
- Updated dependencies [1d6ba03]
- Updated dependencies [c4c15dc]
- Updated dependencies [39c59b7]
- Updated dependencies [8a2a494]
- Updated dependencies [ed8a80e]
- Updated dependencies [7db275f]
- Updated dependencies [25c65f0]
- Updated dependencies [93fcc94]
- Updated dependencies [357e8d7]
- Updated dependencies [69b57c0]
- Updated dependencies [a60d266]
- Updated dependencies [47d5cd8]
- Updated dependencies [c3f4933]
- Updated dependencies [6fd967f]
- Updated dependencies [dd7e02e]
- Updated dependencies [5b28246]
- Updated dependencies [5330101]
- Updated dependencies [d52f8e7]
- Updated dependencies [ac38920]
- Updated dependencies [5186e6c]
- Updated dependencies [afaeb50]
- Updated dependencies [1d86910]
- Updated dependencies [7ed9659]
- Updated dependencies [e974e91]
- Updated dependencies [33fe189]
- Updated dependencies [58a6562]
- Updated dependencies [b88ba60]
- Updated dependencies [eb8dfc6]
- Updated dependencies [c0555ee]
- Updated dependencies [9314f28]
- Updated dependencies [1f03ca0]
- Updated dependencies [ae38258]
- Updated dependencies [4223ad5]
- Updated dependencies [cab96c3]
- Updated dependencies [319e930]
- Updated dependencies [5d46712]
- Updated dependencies [ba7b0c8]
- Updated dependencies [690cade]
- Updated dependencies [690cade]
- Updated dependencies [15ff04b]
- Updated dependencies [15ff04b]
- Updated dependencies [16e2ddb]
- Updated dependencies [1b0cc27]
- Updated dependencies [4558e76]
- Updated dependencies [13884fb]
- Updated dependencies [a690072]
- Updated dependencies [b39769d]
- Updated dependencies [6c76314]
- Updated dependencies [05e1e7d]
- Updated dependencies [126eaa7]
- Updated dependencies [d41d15d]
- Updated dependencies [5d13b9f]
- Updated dependencies [fe10851]
- Updated dependencies [1325949]
- Updated dependencies [f96575a]
- Updated dependencies [5a7a956]
- Updated dependencies [9c67a73]
- Updated dependencies [7d2972b]
- Updated dependencies [aefed28]
- Updated dependencies [94ae1eb]
- Updated dependencies [c5acac9]
- Updated dependencies [94ae1eb]
- Updated dependencies [44c1fb9]
- Updated dependencies [a44ebc0]
- Updated dependencies [94ae1eb]
- Updated dependencies [c5e140e]
- Updated dependencies [7adef30]
- Updated dependencies [dc13755]
- Updated dependencies [8ad14c1]
- Updated dependencies [30447b6]
- Updated dependencies [b50d549]
- Updated dependencies [9b8a8ac]
- Updated dependencies [6f70a51]
- Updated dependencies [2c0c1b7]
- Updated dependencies [30b0171]
- Updated dependencies [69c479c]
- Updated dependencies [adc3189]
- Updated dependencies [f654d63]
- Updated dependencies [77b8ee3]
- Updated dependencies [eef5bee]
- Updated dependencies [055c845]
- Updated dependencies [373745e]
- Updated dependencies [be37ffd]
- Updated dependencies [a818957]
- Updated dependencies [8c08954]
- Updated dependencies [d04e3aa]
- Updated dependencies [78093bb]
- Updated dependencies [cd46f1d]
- Updated dependencies [48d8bd1]
- Updated dependencies [c9950db]
- Updated dependencies [53f0517]
- Updated dependencies [990d972]
- Updated dependencies [53f0517]
- Updated dependencies [d8bff94]
- Updated dependencies [ab1df64]
- Updated dependencies [b891245]
- Updated dependencies [a26a66b]
- Updated dependencies [84010df]
- Updated dependencies [4555bfc]
- Updated dependencies [b065d6f]
- Updated dependencies [1a0fcb9]
  - @weasel-js/routing@2.1.0
  - @weasel-js/core@2.1.0
  - @weasel-js/prefs-schema@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/gestures@2.1.0
  - @weasel-js/font@2.1.0
  - @weasel-js/quantity@2.1.0
  - @weasel-js/ui-logic@2.1.0
  - @weasel-js/text@2.1.0
  - @weasel-js/theme@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0
  - @weasel-js/ui-input@2.1.0
  - @weasel-js/loupe@2.1.0
  - @weasel-js/icons@2.1.0
  - @weasel-js/menu@2.1.0

## 2.0.0

### Major Changes

- d30a709: A HUD button's listeners go through `subscribe(event, handler)`, which returns the unsubscribe; `on` and `off` are gone.
  
  ```ts
  // before
  button.on('press', onPress);
  button.off('press', onPress);
  // after
  const off = button.subscribe('press', onPress);
  off();
  ```
  
  <!-- entry: breaking api -->
- dc3303d: `HudHost` drops `registerLayer`, which no HUD ever called.
  
  A host bound with `hud.bind` gets redraw requests and frames, never a layer; `attachHud` registers the HUD's layer itself. Drop `registerLayer` from a host object written for `hud.bind`.
  
  <!-- entry: breaking -->
- abd84d2: `hudList` is `hudItemList`, the HUD twin of the DOM's `domItemList`.
  
  ```ts
  // before
  hudList.measure(input, constraints, hudMeasureEnv(ctx));
  // after
  hudItemList.measure(input, constraints, hudMeasureEnv(ctx));
  ```
  
  <!-- entry: breaking api -->
- 85bd4fb: The HUD menu takes its row heights, padding, columns, and font size from the theme, as the DOM context menu does.
  
  Its panels are now measured by `@weasel-js/ui-logic`'s `measureMenuPanel` in the HUD's resolved theme, so in the
  built-in theme its text is 15px rather than 13px and a row's label starts after a 16px icon column. The
  `DEFAULT_MENU_METRICS` constant, the `MenuMetrics` type, and `createMenuWidget`'s `metrics` option are gone: set the
  theme's tokens instead.
  
  ```ts
  // before
  createMenuWidget({ ...opts, metrics: { ...DEFAULT_MENU_METRICS, rowHeight: 28 } });
  // after: a theme whose --wzl-control-h-sm is 28px
  ```
  
  <!-- entry: breaking visual -->
- 7879c7d: `Hud.markDirty()` is `Hud.requestRedraw()`, the name the kit's hosts use; it asks the host to paint and sets no flag.
  
  ```ts
  // before
  hud.markDirty();
  // after
  hud.requestRedraw();
  ```
  
  <!-- entry: breaking api -->
- f8be4b5: `measureLabel` is `textWidth`, since it measures the width of any text, not only a label.
  
  ```ts
  // before
  const width = measureLabel(text, 13, family);
  // after
  const width = textWidth(text, 13, family);
  ```
  
  <!-- entry: breaking api -->
- 85f10af: hud widget bounds and options name their size `width` and `height`, so a widget's bounds pass straight to geom and the renderer.
  
  `WidgetBounds` is now geom's `Rect`. `ButtonOptions`, `RectOptions`, `ImageOptions`, `ListOptions` and `WindowOptions` take `width`/`height` in place of `w`/`h`, and `WindowOptions` takes `minWidth`/`minHeight` in place of `minW`/`minH`. `SourceRect` is removed; an image's `source` is a geom `Rect`.
  
  ```ts
  // before
  hud.window({ id: 'tools', x: 12, y: 12, w: 240, h: 180, minW: 120, title: 'Tools' });
  const right = widget.bounds.x + widget.bounds.w;
  // after
  hud.window({ id: 'tools', x: 12, y: 12, width: 240, height: 180, minWidth: 120, title: 'Tools' });
  const right = widget.bounds.x + widget.bounds.width;
  ```
  
  <!-- entry: breaking api -->
- b9f3a12: A menu row built from an action shows the action's or variant's declared `shortcut` text, as the palette and bars already did.
  
  `MenuItemEntry.shortcut` is `MenuShortcut | string`: a string is printed as written. Code that formats it has to handle both.
  
  ```ts
  // before
  formatShortcut(entry.shortcut);
  // after
  typeof entry.shortcut === 'string' ? entry.shortcut : formatShortcut(entry.shortcut);
  ```
  
  <!-- entry: breaking fix -->
- 0362193: Bindings and triggers of the plugin packages' actions that read params are checked against their `ActionParamSchema` entries.
  
  Each package merges its entries into routing's schema from its own `actionParamSchema.ts`: the diagram's label, waypoint, lane, container-title, off-page, rename-group, and sequence actions; `hud.press`, `hud.release`, `hud.doubleClick`, `hud.contextMenu`, `hud.longPress`, and `hud.wheel`; `loupe.aim` and `loupe.magnify`; `minimap.center` and `minimap.zoom`; `bone.pick`, `weight.paint`, and `weight.click`; `lab.zoom`, `camera.tap`, and `loupe.follow`; `loupe.compare.with` and `loupe.compare.dpr`; and `camera.dolly`. New exported types: diagram's `DrawMessageParams` and `WrapFragmentParams`, `HudPointParams`, `HudWheelParams`, `LoupeAimParams`, `MinimapZoomParams`, `WeightBrushParams`, `LabZoomParams`, `DollyParams`, guides' `DistanceReadoutParams`, and forge's `ForgeCompareParams` and `ForgeComparison` from `@weasel-js/forge/shell`.
  
  This is breaking for code that passes one of these ids params its entry does not declare: that is now a type error. `useDocClipboard`'s `commands.paste.keys` takes `clipboard.paste`'s params. The diagram's `*ScratchOf` readers take the hit as `unknown`.
  
  <!-- entry: breaking api -->
- 97cce9d: The many-at-once selection mode is `'multiple'` everywhere, as React Aria spells it, and a mode prop is `selectionMode`.
  
  `SelectionMode` is `'single' | 'multiple'`, so `useSelection`'s `mode`, `selectionOptions` and `<SceneCanvas selectionMode>` take `'multiple'` in place of `'multi'`. `<ItemList>`'s `selection` prop, `ListModeInput.selection` and the HUD list's `selection` option are `selectionMode`.
  
  ```tsx
  // before
  useSelection({ scene, mode: 'multi' });
  <ItemList rows={rows} selection="multi" />
  // after
  useSelection({ scene, mode: 'multiple' });
  <ItemList rows={rows} selectionMode="multiple" />
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 36757b1: `Button` takes `size="xs"`, a 22px button for dense chrome such as a title bar.
  
  It stands at `--wzl-control-h-xs` with the small type, a 12px glyph and tight padding, and is square when icon-only. `measureButton` and the HUD button take it too, through the new `ButtonSize` type. Only a button takes `xs`: `ControlSize` and `ControlSizeScope` stay `sm` / `md`, since no other control has a design at that height.
  
  <!-- entry: new api -->
- 5c29e3b: A HUD list given a `height` shorter than its rows clips them to its bounds and scrolls, so every row it draws can be pressed.
  
  The wheel scrolls it, and the keyboard's row is kept in view; the list claims the wheel only while it has rows to scroll to. `ListWidget.scrollTop` reads the scroll, and `HudListState.scrollTop` sets it for `hudItemList.draw`.
  
  <!-- entry: fix api -->
- ff89d8d: `attachMenuHost(hud, host)` places the menu on the canvas the HUD is attached to, so `toCanvas` and `canvasSize` are optional.
  
  A HUD answers in its canvas's space through `hud.toCanvas(client)` and `hud.canvasSize()`, which `attachHud` fills from the canvas element. A `HudHost` of your own can supply them as `toCanvas` and `size`.
  
  <!-- entry: api -->
- fe37376: A widget taken off a HUD, or disposed, while hovered or pressed hears no later `hoverleave` or `cancel`.
  
  `HudHitPayload` carries the `hud` the widget is on.
  
  <!-- entry: fix api -->
- 70756b3: A measured menu panel fits its current row's label at the bold weight the DOM menu draws it in, so the HUD panel is as wide as the DOM one.
  
  `MenuRowFace` takes `current`, and `MenuPanelMetrics` gives the `currentFont` it is measured in.
  
  <!-- entry: fix api -->

### Patch Changes

- deeab94: ui, hud, devtools, and prefs-editor's declarations resolve under `moduleResolution: NodeNext`, so their types no longer read as `any` there.
  
  <!-- entry: fix -->
- 4d047bf: `createButton` refusing empty bounds says the width and height it was given, as `createRect` and `createImage` do.
  
  <!-- entry: fix -->
- c9f01ff: A HUD button label wider than the button ends in an ellipsis inside it, rather than drawing past the button's edge.
  
  <!-- entry: fix visual -->
- 23cf40d: A focused HUD button presses once when Space is released, as a native button does, rather than on Space's keydown and every auto-repeat.
  
  Enter still presses on keydown. A Space released after focus left the button presses nothing.
  
  <!-- entry: fix -->
- 568e066: `attachHud` throws, saying why, when its `font` pair differs from the one another HUD on the page registered the HUD font from.
  
  Every HUD shares that one family. Give each HUD the same `font`, or register the other atlas under a family of its own and pass its name.
  
  <!-- entry: fix behavior -->
- ed0da6a: A HUD list label too long for its row ends in an ellipsis inside the row, as ui's `ItemList` does, rather than drawing past the list.
  
  <!-- entry: fix visual -->
- 5719dc8: A HUD list's keyboard, hovered and pressed rows stay on their rows when `setRows` inserts or reorders them.
  
  Enter or a release activates the row it was on.
  
  A removed keyboard row hands the keyboard to the row now in its place; a removed pressed row activates nothing on release.
  
  <!-- entry: fix -->
- 0e16d0f: A loupe whose window is taken off the HUD with `hud.remove` stops routing input and takes its lens view off the canvas.
  
  <!-- entry: fix -->
- 1f8e774: Two loupes on one canvas each keep their own lens view, so each window shows its own aim and factor and an interactive one keeps its input.
  
  <!-- entry: fix -->
- 59811e4: A HUD menu text row's edit ends, keeping what was typed, once the submenu holding it closes.
  
  Keys then drive the menu again.
  
  <!-- entry: fix -->
- e994ba8: A HUD menu color picker's Hex row always shows and edits the color the picker holds.
  
  Hex typed into it is written even when it matches what was typed there before.
  
  <!-- entry: fix -->
- 021b614: `attachMenuHost` uses the hud's `toCanvas` and `canvasSize` when either option is passed as `undefined`, rather than throwing when the menu opens.
  
  <!-- entry: fix -->
- c89788c: A HUD menu color picker draws each swatch at the alpha the color holds now, the color choosing it writes.
  
  <!-- entry: fix visual -->
- 7c33ab3: A HUD menu color picker's swatch rows read to assistive technology as radio rows, one of a set, rather than as independent checkboxes.
  
  <!-- entry: fix -->
- f1a4ff5: Text typed into a HUD menu text row stays inside the row's value column, scrolled to keep the caret in view.
  
  <!-- entry: fix visual -->
- 155ff9f: A press on a HUD widget that does not claim `pointer` leaves keyboard focus with the canvas, as the press itself goes to the scene.
  
  <!-- entry: fix -->
- 0ce98d3: A HUD widget hears `cancel` for a press that never becomes a click or a drag.
  
  That is a press a long-press took, one a second finger took for a pinch, or one the browser canceled. The `cancel` arrives when that pointer is released or lost, so a held button no longer stays lit and a held stepper chip stops repeating.
  
  <!-- entry: fix -->
- d39064a: Off Apple platforms, a HUD menu's text field reads mod as Ctrl alone, as the rest of the kit does.
  
  Meta (the Windows key) no longer selects all or holds a key there.
  
  <!-- entry: behavior -->
- 5117a3c: A hud menu's text row puts the caret, the selection and a click where right-to-left text is drawn, once a bidi engine is registered.
  
  A selection that crosses a change of direction is drawn as one band per stretch. `@weasel-js/core` now exports `registeredBidi`, the engine `registerBidi` was last given.
  
  <!-- entry: fix api -->
- 92cea11: HUD theme tokens, Ctrl editing keys and glyph SVG attributes named like `constructor` no longer resolve to built-ins.
  
  <!-- entry: fix -->
- 7b9b172: A `useLoupe` given layers on one pane of a shared canvas magnifies and samples the pane it aims at.
  
  <!-- entry: fix -->
- 7b488a4: A HUD window's content click and its drag part at the `gestures.dragPx` kit setting, where the canvas parts every other click from a drag.
  
  <!-- entry: fix -->
- d587dba: A HUD window is pulled back onto the canvas when the canvas shrinks past it, so its titlebar stays in reach.
  
  The move is reported through `onMove`.
  
  <!-- entry: fix -->
- 63e6582: A HUD window's drag goes on when its `onMove` or `onResize` calls `setBounds` to snap or constrain it.
  
  A `setBounds` from anywhere else still ends a drag in flight.
  
  <!-- entry: fix -->
- 3ed16df: A HUD window title too long for its titlebar stays on one line, ending in an ellipsis short of the close box.
  
  <!-- entry: fix visual -->
- e5d2389: The tarball no longer publishes declarations for test fixtures, test helpers and lab views.
  
  <!-- entry: fix -->
- 7666c34: The published packages no longer ship declarations for the helpers their stories use, such as ui's keycap story fonts.
  
  A module only stories import is named `*.story.ts` or `*.story.tsx`, and the declaration build leaves it out with the stories.
  
  <!-- entry: fix -->
- Updated dependencies [5099ca3]
- Updated dependencies [e5f53c6]
- Updated dependencies [74e52e2]
- Updated dependencies [617fd6c]
- Updated dependencies [03c5f2f]
- Updated dependencies [fe3c2df]
- Updated dependencies [cd84e27]
- Updated dependencies [8d7296a]
- Updated dependencies [33d9b95]
- Updated dependencies [2a3a075]
- Updated dependencies [5ad99b6]
- Updated dependencies [4204bdb]
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [9c88969]
- Updated dependencies [d764d06]
- Updated dependencies [f1bc116]
- Updated dependencies [effe879]
- Updated dependencies [db9988a]
- Updated dependencies [a98ad34]
- Updated dependencies [5f856dc]
- Updated dependencies [7f25db9]
- Updated dependencies [c3a8dea]
- Updated dependencies [c7e5656]
- Updated dependencies [2c2ab71]
- Updated dependencies [e6b28fe]
- Updated dependencies [e72e26a]
- Updated dependencies [0090147]
- Updated dependencies [643c699]
- Updated dependencies [0dc7968]
- Updated dependencies [ca5bcb0]
- Updated dependencies [f4d8b83]
- Updated dependencies [6da5a3b]
- Updated dependencies [4fb8cbf]
- Updated dependencies [a7dab9f]
- Updated dependencies [63fbbdf]
- Updated dependencies [3f23bc8]
- Updated dependencies [4a642f5]
- Updated dependencies [b508e1a]
- Updated dependencies [36757b1]
- Updated dependencies [9249b26]
- Updated dependencies [f20931c]
- Updated dependencies [15072f4]
- Updated dependencies [44848fe]
- Updated dependencies [9a3bf41]
- Updated dependencies [edcd3a6]
- Updated dependencies [3bf5d6c]
- Updated dependencies [b5d4882]
- Updated dependencies [315f5ee]
- Updated dependencies [97f1f86]
- Updated dependencies [1566d81]
- Updated dependencies [6bbc0e5]
- Updated dependencies [33c1e37]
- Updated dependencies [62f5560]
- Updated dependencies [7199e23]
- Updated dependencies [88f90f5]
- Updated dependencies [df7ba95]
- Updated dependencies [da5f6da]
- Updated dependencies [6fb8869]
- Updated dependencies [ec44e4c]
- Updated dependencies [063b00c]
- Updated dependencies [174d6ef]
- Updated dependencies [bfc8672]
- Updated dependencies [8dd351a]
- Updated dependencies [8a1c306]
- Updated dependencies [c4cb671]
- Updated dependencies [840a01b]
- Updated dependencies [f172abc]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [39fd347]
- Updated dependencies [f5058e3]
- Updated dependencies [29d293c]
- Updated dependencies [0c07b8d]
- Updated dependencies [6cef61c]
- Updated dependencies [76a1854]
- Updated dependencies [fcc5602]
- Updated dependencies [aaa6a30]
- Updated dependencies [1857565]
- Updated dependencies [41c0399]
- Updated dependencies [269320b]
- Updated dependencies [c3935f7]
- Updated dependencies [fcc31eb]
- Updated dependencies [8bc6d64]
- Updated dependencies [c3da788]
- Updated dependencies [9621063]
- Updated dependencies [869d865]
- Updated dependencies [42aab0c]
- Updated dependencies [d3d65f1]
- Updated dependencies [3a00602]
- Updated dependencies [ab7f613]
- Updated dependencies [95ddf7a]
- Updated dependencies [b1989a6]
- Updated dependencies [daa7a4d]
- Updated dependencies [9f5155f]
- Updated dependencies [86e1580]
- Updated dependencies [06303a3]
- Updated dependencies [8278212]
- Updated dependencies [1b27b2f]
- Updated dependencies [2a0b5f3]
- Updated dependencies [a529c26]
- Updated dependencies [f44131a]
- Updated dependencies [394cc06]
- Updated dependencies [a4e0df7]
- Updated dependencies [bfef616]
- Updated dependencies [d0ec6bd]
- Updated dependencies [3742696]
- Updated dependencies [fd63c16]
- Updated dependencies [8c58288]
- Updated dependencies [964a242]
- Updated dependencies [7cfda30]
- Updated dependencies [93b6009]
- Updated dependencies [37baa8c]
- Updated dependencies [e8e7f2f]
- Updated dependencies [e8e7f2f]
- Updated dependencies [e8e7f2f]
- Updated dependencies [5a8ac8c]
- Updated dependencies [e8e7f2f]
- Updated dependencies [963f8fd]
- Updated dependencies [5c345b8]
- Updated dependencies [b0905a2]
- Updated dependencies [1c9986a]
- Updated dependencies [1c9986a]
- Updated dependencies [83ad38f]
- Updated dependencies [0200213]
- Updated dependencies [e8e7f2f]
- Updated dependencies [b05583a]
- Updated dependencies [77bfacf]
- Updated dependencies [f585154]
- Updated dependencies [15a05d9]
- Updated dependencies [74202d3]
- Updated dependencies [c30911d]
- Updated dependencies [c569caf]
- Updated dependencies [280f9fc]
- Updated dependencies [4844d4d]
- Updated dependencies [43fb985]
- Updated dependencies [59944c1]
- Updated dependencies [6d2bb1e]
- Updated dependencies [106749f]
- Updated dependencies [e9897c7]
- Updated dependencies [075971c]
- Updated dependencies [04cd5f3]
- Updated dependencies [2940a77]
- Updated dependencies [2ab2678]
- Updated dependencies [93a7c62]
- Updated dependencies [b05583a]
- Updated dependencies [6f94fe3]
- Updated dependencies [0a2be4b]
- Updated dependencies [5477214]
- Updated dependencies [5f6ebf3]
- Updated dependencies [b76c25e]
- Updated dependencies [5614b4e]
- Updated dependencies [e21ec2d]
- Updated dependencies [386bbfc]
- Updated dependencies [ac792e8]
- Updated dependencies [3fdbc32]
- Updated dependencies [9430cf9]
- Updated dependencies [5f6ebf3]
- Updated dependencies [95d06c3]
- Updated dependencies [3e32141]
- Updated dependencies [9231556]
- Updated dependencies [63c1844]
- Updated dependencies [fd2cbc8]
- Updated dependencies [fd2cbc8]
- Updated dependencies [b0905a2]
- Updated dependencies [a8d34ac]
- Updated dependencies [66e447b]
- Updated dependencies [e9f7adf]
- Updated dependencies [bfb8442]
- Updated dependencies [4a2b3cc]
- Updated dependencies [1bd148d]
- Updated dependencies [7064286]
- Updated dependencies [e67d322]
- Updated dependencies [6316070]
- Updated dependencies [0d810a1]
- Updated dependencies [ece64a6]
- Updated dependencies [9249b26]
- Updated dependencies [d917fd4]
- Updated dependencies [37c0385]
- Updated dependencies [fcc5602]
- Updated dependencies [a2df698]
- Updated dependencies [794862e]
- Updated dependencies [5cf9f61]
- Updated dependencies [5db5049]
- Updated dependencies [656a653]
- Updated dependencies [42d49af]
- Updated dependencies [94c8e4c]
- Updated dependencies [4a93e4b]
- Updated dependencies [eca2b03]
- Updated dependencies [fcfefd4]
- Updated dependencies [7252e96]
- Updated dependencies [f4ac9bc]
- Updated dependencies [81b7535]
- Updated dependencies [bfc26b4]
- Updated dependencies [2503372]
- Updated dependencies [bde7b24]
- Updated dependencies [53ba27c]
- Updated dependencies [de462a6]
- Updated dependencies [03c5f2f]
- Updated dependencies [8764186]
- Updated dependencies [f3c2f12]
- Updated dependencies [81f2080]
- Updated dependencies [84a4212]
- Updated dependencies [47fa777]
- Updated dependencies [7542fc9]
- Updated dependencies [319879e]
- Updated dependencies [8d7296a]
- Updated dependencies [e6ec996]
- Updated dependencies [9a3bf41]
- Updated dependencies [d3d3973]
- Updated dependencies [22c6086]
- Updated dependencies [efe82c4]
- Updated dependencies [df9dba4]
- Updated dependencies [3833307]
- Updated dependencies [2729716]
- Updated dependencies [966b087]
- Updated dependencies [2f56e64]
- Updated dependencies [85fd57d]
- Updated dependencies [2f7e04a]
- Updated dependencies [a5bed98]
- Updated dependencies [9b8f83b]
- Updated dependencies [143e763]
- Updated dependencies [746912f]
- Updated dependencies [3a0b3b7]
- Updated dependencies [b667930]
- Updated dependencies [dc92ea4]
- Updated dependencies [15328d8]
- Updated dependencies [ebd0424]
- Updated dependencies [0046729]
- Updated dependencies [cfc0732]
- Updated dependencies [711be7d]
- Updated dependencies [15d434b]
- Updated dependencies [60ca157]
- Updated dependencies [15a08cc]
- Updated dependencies [5a805e9]
- Updated dependencies [81f2080]
- Updated dependencies [fcc5602]
- Updated dependencies [f6ee3ea]
- Updated dependencies [8c58288]
- Updated dependencies [084198c]
- Updated dependencies [b0d7740]
- Updated dependencies [df9a774]
- Updated dependencies [a639e4d]
- Updated dependencies [64fed84]
- Updated dependencies [964a242]
- Updated dependencies [1566d81]
- Updated dependencies [2755b11]
- Updated dependencies [49aa4d8]
- Updated dependencies [dc881e4]
- Updated dependencies [583bd6d]
- Updated dependencies [d353c85]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [95ca540]
- Updated dependencies [180ec74]
- Updated dependencies [36dac61]
- Updated dependencies [4674f07]
- Updated dependencies [9787bca]
- Updated dependencies [16a2eed]
- Updated dependencies [3eb3209]
- Updated dependencies [2ac34a7]
- Updated dependencies [7e60049]
- Updated dependencies [4434e35]
- Updated dependencies [c7db707]
- Updated dependencies [d26152c]
- Updated dependencies [a3136aa]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [c3da9af]
- Updated dependencies [824eca6]
- Updated dependencies [6bb95ac]
- Updated dependencies [6619ff1]
- Updated dependencies [3c212ef]
- Updated dependencies [23d94db]
- Updated dependencies [ac8e807]
- Updated dependencies [fb47e9b]
- Updated dependencies [50900c3]
- Updated dependencies [d916cae]
- Updated dependencies [98df398]
- Updated dependencies [77670c1]
- Updated dependencies [c131bff]
- Updated dependencies [c117e62]
- Updated dependencies [89f4197]
- Updated dependencies [95a1a63]
- Updated dependencies [a343f1b]
- Updated dependencies [221fe20]
- Updated dependencies [cc5b0c3]
- Updated dependencies [9455fc1]
- Updated dependencies [6606d90]
- Updated dependencies [5879169]
- Updated dependencies [959af37]
- Updated dependencies [890ce71]
- Updated dependencies [5e44587]
- Updated dependencies [da15963]
- Updated dependencies [e95a396]
- Updated dependencies [8e5f1cf]
- Updated dependencies [57df97b]
- Updated dependencies [4daf896]
- Updated dependencies [dbf591e]
- Updated dependencies [d4a593d]
- Updated dependencies [662f94f]
- Updated dependencies [956a71a]
- Updated dependencies [7001f43]
- Updated dependencies [558f742]
- Updated dependencies [39422f9]
- Updated dependencies [b1cfa76]
- Updated dependencies [bb7be0b]
- Updated dependencies [1cee200]
- Updated dependencies [9339b45]
- Updated dependencies [4be1a3f]
- Updated dependencies [787c496]
- Updated dependencies [37514fc]
- Updated dependencies [bebd64f]
- Updated dependencies [4baee32]
- Updated dependencies [8745b50]
- Updated dependencies [df2ae04]
- Updated dependencies [7dbeddb]
- Updated dependencies [dbf591e]
- Updated dependencies [839a4b2]
- Updated dependencies [1810479]
- Updated dependencies [d598b83]
- Updated dependencies [8c2d558]
- Updated dependencies [2ddb6a5]
- Updated dependencies [4e54b4e]
- Updated dependencies [65e8ece]
- Updated dependencies [1bf22f4]
- Updated dependencies [37ce380]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [79d4797]
- Updated dependencies [a947127]
- Updated dependencies [7e5b389]
- Updated dependencies [cf24657]
- Updated dependencies [1d5a968]
- Updated dependencies [95bd84c]
- Updated dependencies [b7e560b]
- Updated dependencies [174d6ef]
- Updated dependencies [cfbecdb]
- Updated dependencies [9c2b3d6]
- Updated dependencies [03f84f2]
- Updated dependencies [8457029]
- Updated dependencies [22eec46]
- Updated dependencies [8fd3d6d]
- Updated dependencies [5b84825]
- Updated dependencies [516bc59]
- Updated dependencies [2338cee]
- Updated dependencies [034f292]
- Updated dependencies [1d207f7]
- Updated dependencies [ed0fff4]
- Updated dependencies [8764186]
- Updated dependencies [a7dab9f]
- Updated dependencies [3a1bfaa]
- Updated dependencies [42f1123]
- Updated dependencies [57a59be]
- Updated dependencies [6416860]
- Updated dependencies [6943c8d]
- Updated dependencies [9b7e01c]
- Updated dependencies [aedb49f]
- Updated dependencies [0aa5132]
- Updated dependencies [7ba3e69]
- Updated dependencies [e044df2]
- Updated dependencies [4a18e17]
- Updated dependencies [67968c3]
- Updated dependencies [27649f2]
- Updated dependencies [5117a3c]
- Updated dependencies [a0f437e]
- Updated dependencies [158f868]
- Updated dependencies [ffcde61]
- Updated dependencies [19f8e39]
- Updated dependencies [c57e67c]
- Updated dependencies [201d32f]
- Updated dependencies [8e43f3f]
- Updated dependencies [5ffc43b]
- Updated dependencies [813a306]
- Updated dependencies [e0f4c91]
- Updated dependencies [df2ae04]
- Updated dependencies [8882b53]
- Updated dependencies [e7561c7]
- Updated dependencies [76c5562]
- Updated dependencies [477eb15]
- Updated dependencies [8649268]
- Updated dependencies [e4f2133]
- Updated dependencies [e4f2133]
- Updated dependencies [4e9c237]
- Updated dependencies [a86bd34]
- Updated dependencies [fd2cbc8]
- Updated dependencies [7165e31]
- Updated dependencies [e5e7aef]
- Updated dependencies [3fe1323]
- Updated dependencies [22a1496]
- Updated dependencies [c3bcbf9]
- Updated dependencies [ea0eef2]
- Updated dependencies [d061e79]
- Updated dependencies [b44408d]
- Updated dependencies [51dc6ab]
- Updated dependencies [f9ab55b]
- Updated dependencies [e70f4da]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [8c63002]
- Updated dependencies [1026606]
- Updated dependencies [5ddbb1f]
- Updated dependencies [38e795b]
- Updated dependencies [aa1dfd3]
- Updated dependencies [e6871f1]
- Updated dependencies [daf6f2e]
- Updated dependencies [595b596]
- Updated dependencies [10e17bb]
- Updated dependencies [8e6f5d2]
- Updated dependencies [9236a1e]
- Updated dependencies [7e5b389]
- Updated dependencies [7e5b389]
- Updated dependencies [fd2cbc8]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [01b8a73]
- Updated dependencies [6eefcb6]
- Updated dependencies [7863d23]
- Updated dependencies [6b7317b]
- Updated dependencies [181fbb3]
- Updated dependencies [24fe665]
- Updated dependencies [082dd1d]
- Updated dependencies [79bd6cc]
- Updated dependencies [5886c61]
- Updated dependencies [a34b3fc]
- Updated dependencies [e7d5f5a]
- Updated dependencies [0b82615]
- Updated dependencies [a0070e8]
- Updated dependencies [b584cc5]
- Updated dependencies [4d469aa]
- Updated dependencies [5886c61]
- Updated dependencies [0b29cea]
- Updated dependencies [c22c9a6]
- Updated dependencies [0ac8104]
- Updated dependencies [b1e9d32]
- Updated dependencies [de8f61d]
- Updated dependencies [a5166b0]
- Updated dependencies [8b65c38]
- Updated dependencies [56784d5]
- Updated dependencies [033c46f]
- Updated dependencies [4cc61de]
- Updated dependencies [f219a71]
- Updated dependencies [812c469]
- Updated dependencies [b54ab5f]
- Updated dependencies [3c8e227]
- Updated dependencies [8c7d44b]
- Updated dependencies [250660c]
- Updated dependencies [ca88052]
- Updated dependencies [f4c19d4]
- Updated dependencies [2f920b2]
- Updated dependencies [6205afe]
- Updated dependencies [6559075]
- Updated dependencies [5f5b06c]
- Updated dependencies [547e39b]
- Updated dependencies [6585e6c]
- Updated dependencies [be6f965]
- Updated dependencies [b2b79f1]
- Updated dependencies [ea36901]
- Updated dependencies [65ac904]
- Updated dependencies [ec23b4e]
- Updated dependencies [d2002e0]
- Updated dependencies [0ecff6a]
- Updated dependencies [b0905a2]
- Updated dependencies [bfc31d6]
- Updated dependencies [de8f61d]
- Updated dependencies [a23ebea]
- Updated dependencies [b10e05f]
- Updated dependencies [cbf6ee4]
- Updated dependencies [44148c3]
- Updated dependencies [70756b3]
- Updated dependencies [15e923d]
- Updated dependencies [6a59fd6]
- Updated dependencies [e72e26a]
- Updated dependencies [e90dcff]
- Updated dependencies [3a3ea2d]
- Updated dependencies [faf09b2]
- Updated dependencies [7977b94]
- Updated dependencies [b9f3a12]
- Updated dependencies [174d6ef]
- Updated dependencies [577b207]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [1ba9061]
- Updated dependencies [dc710e2]
- Updated dependencies [0c1b6a6]
- Updated dependencies [b6ae714]
- Updated dependencies [a64cc29]
- Updated dependencies [e737c0f]
- Updated dependencies [69399bc]
- Updated dependencies [d9c51c0]
- Updated dependencies [d19f8cc]
- Updated dependencies [717a531]
- Updated dependencies [3a50e80]
- Updated dependencies [f522122]
- Updated dependencies [36dc93a]
- Updated dependencies [11b0336]
- Updated dependencies [00a0e96]
- Updated dependencies [fa288ff]
- Updated dependencies [02087eb]
- Updated dependencies [75ef9fb]
- Updated dependencies [8aeb224]
- Updated dependencies [e549ad3]
- Updated dependencies [fd2cbc8]
- Updated dependencies [dc881e4]
- Updated dependencies [fb4710c]
- Updated dependencies [46440b6]
- Updated dependencies [db54baf]
- Updated dependencies [bbf58f0]
- Updated dependencies [65703dc]
- Updated dependencies [42aab0c]
- Updated dependencies [ac18636]
- Updated dependencies [5d3b9b7]
- Updated dependencies [adb1290]
- Updated dependencies [9204311]
- Updated dependencies [3f575e2]
- Updated dependencies [a0bb229]
- Updated dependencies [aedb49f]
- Updated dependencies [9a3e262]
- Updated dependencies [0bb9ac6]
- Updated dependencies [067cf55]
- Updated dependencies [b750660]
- Updated dependencies [5b5d307]
- Updated dependencies [dc881e4]
- Updated dependencies [7b298cb]
- Updated dependencies [0a05da3]
- Updated dependencies [3e108b4]
- Updated dependencies [f4e98a4]
- Updated dependencies [b323f97]
- Updated dependencies [0bb71da]
- Updated dependencies [fa5c2d9]
- Updated dependencies [4810ef4]
- Updated dependencies [4bda721]
- Updated dependencies [b29a94e]
- Updated dependencies [5531792]
- Updated dependencies [c129ce1]
- Updated dependencies [43bf365]
- Updated dependencies [c8f84f3]
- Updated dependencies [c0d43ee]
- Updated dependencies [d73bd9f]
- Updated dependencies [4ee45ab]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [e4a8c4f]
- Updated dependencies [e4a8c4f]
- Updated dependencies [a791e92]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [fd2cbc8]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [c5e5476]
- Updated dependencies [56089ae]
- Updated dependencies [d5d22cb]
- Updated dependencies [d7de41f]
- Updated dependencies [f544aeb]
- Updated dependencies [c8b8348]
- Updated dependencies [1e1d4c6]
- Updated dependencies [33b9074]
- Updated dependencies [dd3fdb0]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [ccd6f25]
- Updated dependencies [527f214]
- Updated dependencies [42169f9]
- Updated dependencies [6d2bb1e]
- Updated dependencies [c4304d4]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [edfe71a]
- Updated dependencies [1a03017]
- Updated dependencies [6a9cd12]
- Updated dependencies [be3711c]
- Updated dependencies [4f03b5d]
- Updated dependencies [c0555fb]
- Updated dependencies [094ba4d]
- Updated dependencies [7d598c5]
- Updated dependencies [6d2bb1e]
- Updated dependencies [cff801a]
- Updated dependencies [ff4504e]
- Updated dependencies [cbb78ec]
- Updated dependencies [0ae8b0c]
- Updated dependencies [d897c83]
- Updated dependencies [8078d25]
- Updated dependencies [c428e9e]
- Updated dependencies [bf94421]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [7645aaa]
- Updated dependencies [7dd8e23]
- Updated dependencies [e265bdc]
- Updated dependencies [24bca7a]
- Updated dependencies [0f60e3d]
- Updated dependencies [0362193]
- Updated dependencies [768acf7]
- Updated dependencies [4bf376e]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [45e100f]
- Updated dependencies [6ab962a]
- Updated dependencies [6ab962a]
- Updated dependencies [0e01d7f]
- Updated dependencies [70076bc]
- Updated dependencies [f8f4954]
- Updated dependencies [b1c09d3]
- Updated dependencies [fa9657c]
- Updated dependencies [f5b75cb]
- Updated dependencies [f41f7ed]
- Updated dependencies [4c8749c]
- Updated dependencies [1e9c740]
- Updated dependencies [586b6c1]
- Updated dependencies [53fb0eb]
- Updated dependencies [47fa777]
- Updated dependencies [47fa777]
- Updated dependencies [fd2cbc8]
- Updated dependencies [9566a40]
- Updated dependencies [9566a40]
- Updated dependencies [68d5da4]
- Updated dependencies [7d67497]
- Updated dependencies [5fa6d0a]
- Updated dependencies [fc665a9]
- Updated dependencies [bb8b8cb]
- Updated dependencies [5fa6d0a]
- Updated dependencies [9566a40]
- Updated dependencies [68d5da4]
- Updated dependencies [914ba92]
- Updated dependencies [6a9a3dc]
- Updated dependencies [e06225e]
- Updated dependencies [d868c48]
- Updated dependencies [4d469aa]
- Updated dependencies [419b1f1]
- Updated dependencies [a3136aa]
- Updated dependencies [5b156c6]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [f976095]
- Updated dependencies [af132bc]
- Updated dependencies [9333b1a]
- Updated dependencies [fc62432]
- Updated dependencies [dd5a540]
- Updated dependencies [85d3d17]
- Updated dependencies [921d4f8]
- Updated dependencies [4a4d7c9]
- Updated dependencies [305f0ce]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [8602bbc]
- Updated dependencies [a3958dc]
- Updated dependencies [6fcc7aa]
- Updated dependencies [59e80c0]
- Updated dependencies [0e80f73]
- Updated dependencies [c873b55]
- Updated dependencies [aedb49f]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [74e37d7]
- Updated dependencies [8f61f88]
- Updated dependencies [231eec5]
- Updated dependencies [6355d18]
- Updated dependencies [fcfefd4]
- Updated dependencies [eeb7c5a]
- Updated dependencies [44848fe]
- Updated dependencies [c4d5642]
- Updated dependencies [aba9531]
- Updated dependencies [c25237f]
- Updated dependencies [b934739]
- Updated dependencies [f1e9773]
- Updated dependencies [b822d40]
- Updated dependencies [88a19c0]
- Updated dependencies [44848fe]
- Updated dependencies [f5e0446]
- Updated dependencies [f6c305d]
- Updated dependencies [00a1f20]
- Updated dependencies [6451f0c]
- Updated dependencies [f3a1232]
- Updated dependencies [d55c488]
- Updated dependencies [56fda8d]
- Updated dependencies [e04e543]
- Updated dependencies [5c778a0]
- Updated dependencies [162f816]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [834d2ca]
- Updated dependencies [457fbc3]
- Updated dependencies [1e80440]
- Updated dependencies [d3b20b9]
- Updated dependencies [86b5903]
- Updated dependencies [647b21c]
- Updated dependencies
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [2076b1b]
- Updated dependencies [429e80c]
- Updated dependencies [49b3b13]
- Updated dependencies [bd25e62]
- Updated dependencies [b425d50]
- Updated dependencies [d962a91]
- Updated dependencies [46ec294]
- Updated dependencies [17d184b]
- Updated dependencies [19387a6]
- Updated dependencies [cabffe5]
- Updated dependencies [f92300d]
- Updated dependencies [07f5db2]
- Updated dependencies [16eca51]
- Updated dependencies [08512ea]
- Updated dependencies [e0bea5a]
- Updated dependencies [82f3868]
- Updated dependencies [6c1ea88]
- Updated dependencies [83ad38f]
- Updated dependencies [82e481d]
- Updated dependencies [87a8b06]
- Updated dependencies [bfc26b4]
- Updated dependencies [d569abf]
- Updated dependencies [36a20d4]
- Updated dependencies [410ba5e]
- Updated dependencies [4e4ddb5]
- Updated dependencies [9d459cd]
- Updated dependencies [76ca845]
- Updated dependencies [4c90808]
- Updated dependencies [431aa8e]
- Updated dependencies [1ac16c5]
- Updated dependencies [a82e65b]
- Updated dependencies [b835405]
- Updated dependencies [bf1cf7b]
- Updated dependencies [c3e773c]
- Updated dependencies [8558f40]
- Updated dependencies [fa8902c]
- Updated dependencies [96de590]
- Updated dependencies [0ac8104]
- Updated dependencies [9bbe3e4]
- Updated dependencies [0c77c8d]
- Updated dependencies [fd2cbc8]
- Updated dependencies [56f8264]
- Updated dependencies [1c6f913]
- Updated dependencies [f20931c]
- Updated dependencies [2241860]
- Updated dependencies [5d7b7b8]
- Updated dependencies [447f742]
- Updated dependencies [0fe19aa]
- Updated dependencies [5339aec]
- Updated dependencies [3a71a1a]
- Updated dependencies [a979682]
- Updated dependencies [d8c22e6]
- Updated dependencies [f11549d]
- Updated dependencies [ab56471]
- Updated dependencies [86b43d1]
- Updated dependencies [eaefc65]
- Updated dependencies [8cce06e]
- Updated dependencies [16d4fab]
- Updated dependencies [edcc040]
- Updated dependencies [1ceadbf]
- Updated dependencies [a47e5ed]
- Updated dependencies [6829ab9]
- Updated dependencies [865ccae]
- Updated dependencies [a47e5ed]
- Updated dependencies [eb82ac9]
- Updated dependencies [795f517]
- Updated dependencies [a26f70d]
- Updated dependencies [aedb49f]
- Updated dependencies [95da921]
- Updated dependencies [6ac9c99]
- Updated dependencies [f39b469]
- Updated dependencies [e752074]
- Updated dependencies [8b73d9a]
- Updated dependencies [002ff57]
- Updated dependencies [31dd479]
- Updated dependencies [2557ab3]
- Updated dependencies [7a7ea82]
- Updated dependencies [a23923e]
- Updated dependencies [9246f97]
- Updated dependencies [843859b]
- Updated dependencies [4816dc3]
- Updated dependencies [97cce9d]
- Updated dependencies [6bfce5e]
- Updated dependencies [9f9a61a]
- Updated dependencies [b646c27]
- Updated dependencies [850db0a]
- Updated dependencies [ef3ebdd]
- Updated dependencies [0828a03]
- Updated dependencies [b92bf56]
- Updated dependencies [0828a03]
- Updated dependencies [f23829c]
- Updated dependencies [9521334]
- Updated dependencies [0177219]
- Updated dependencies [670aeb3]
- Updated dependencies [6a9b37e]
- Updated dependencies [12cfcfc]
- Updated dependencies [f86aaa2]
- Updated dependencies [6222db5]
- Updated dependencies [415e5b8]
- Updated dependencies [033c46f]
- Updated dependencies [e68cb62]
- Updated dependencies [29135cb]
- Updated dependencies [4e54b4e]
- Updated dependencies [4e54b4e]
- Updated dependencies [4e54b4e]
- Updated dependencies [16e4b0b]
- Updated dependencies [7bc2c18]
- Updated dependencies [dc5efa8]
- Updated dependencies [510347b]
- Updated dependencies [8f28726]
- Updated dependencies [fb69a95]
- Updated dependencies [a45338c]
- Updated dependencies [fb69a95]
- Updated dependencies [3f575e2]
- Updated dependencies [4f9848f]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [ff8c1f9]
- Updated dependencies [a6e8651]
- Updated dependencies [26cdc89]
- Updated dependencies [7cace1d]
- Updated dependencies [a86bd34]
- Updated dependencies [c11f37e]
- Updated dependencies [cb6e47b]
- Updated dependencies [e39dbc5]
- Updated dependencies [1c0046a]
- Updated dependencies [a34f319]
- Updated dependencies [cbcd314]
- Updated dependencies [9e23aea]
- Updated dependencies [dee342f]
- Updated dependencies [98d2f9a]
- Updated dependencies [ad94222]
- Updated dependencies [cf2ad81]
- Updated dependencies [6bdf14d]
- Updated dependencies [6bea0c5]
- Updated dependencies [8635c1a]
- Updated dependencies [7e90922]
- Updated dependencies [78dd590]
- Updated dependencies [d3f717d]
- Updated dependencies [2b0def2]
- Updated dependencies [80b8f57]
- Updated dependencies [1a9548b]
- Updated dependencies [27704ec]
- Updated dependencies [60c082d]
- Updated dependencies [46ec294]
- Updated dependencies [ae15ab8]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [de2d442]
- Updated dependencies [4c592ae]
- Updated dependencies [3a28bbb]
- Updated dependencies [a0d5f84]
- Updated dependencies [6153ae7]
- Updated dependencies [3551ece]
- Updated dependencies [fd2cbc8]
- Updated dependencies [959f804]
- Updated dependencies [6b5336b]
- Updated dependencies [dc881e4]
- Updated dependencies [30e2485]
- Updated dependencies [95083bc]
- Updated dependencies [cbaa22a]
- Updated dependencies [bb03b55]
- Updated dependencies [1377fab]
- Updated dependencies [9199cb5]
- Updated dependencies [8ac8a64]
- Updated dependencies [de1e1c0]
- Updated dependencies [4aaefe7]
- Updated dependencies [c356829]
- Updated dependencies [fcc5602]
- Updated dependencies [cbf500e]
- Updated dependencies [c5a7102]
- Updated dependencies [3871e2f]
- Updated dependencies [c3f3d9a]
- Updated dependencies [5548d73]
- Updated dependencies [e824816]
- Updated dependencies [3871e2f]
- Updated dependencies [4377fe2]
- Updated dependencies [45559fc]
- Updated dependencies [685bc3d]
- Updated dependencies [6111c56]
- Updated dependencies [accc590]
- Updated dependencies [4b0b9df]
- Updated dependencies [f9ed89f]
- Updated dependencies [a23ebea]
- Updated dependencies [8d3c536]
- Updated dependencies [fd2cbc8]
- Updated dependencies [9d1f28d]
- Updated dependencies [f4115e7]
- Updated dependencies [81da21a]
- Updated dependencies [c9df176]
- Updated dependencies [75518d4]
- Updated dependencies [854cd17]
- Updated dependencies [3aafef6]
- Updated dependencies [e441f69]
- Updated dependencies [85a0736]
- Updated dependencies [47af125]
- Updated dependencies [bd11878]
- Updated dependencies [9331aee]
- Updated dependencies [a722c3d]
- Updated dependencies [9b9f025]
- Updated dependencies [3cf6a17]
- Updated dependencies [3cf6a17]
- Updated dependencies [e246e43]
- Updated dependencies [13f859a]
- Updated dependencies [378f057]
- Updated dependencies [e8148f6]
- Updated dependencies [2165b78]
- Updated dependencies [2405236]
- Updated dependencies [189f069]
- Updated dependencies [5e35297]
- Updated dependencies [dab3f16]
- Updated dependencies [a236fa9]
- Updated dependencies [f7d58d1]
- Updated dependencies [148d382]
- Updated dependencies [5e9987f]
- Updated dependencies [ae102fe]
- Updated dependencies [613fb76]
- Updated dependencies [2509807]
- Updated dependencies [0aa733f]
- Updated dependencies [2dbf2ba]
- Updated dependencies [592ccf8]
- Updated dependencies [4bbf7c0]
- Updated dependencies [73423ec]
- Updated dependencies [bc84e18]
- Updated dependencies [bcf156e]
- Updated dependencies [13de9ee]
- Updated dependencies [c0963ed]
- Updated dependencies [ae7832a]
- Updated dependencies [e34dfcc]
- Updated dependencies [0315c53]
- Updated dependencies [b48a618]
- Updated dependencies [ce0c92a]
- Updated dependencies [8ac733d]
- Updated dependencies [dc784c7]
- Updated dependencies [aa5bf43]
- Updated dependencies [8f1cf20]
- Updated dependencies [33f8369]
- Updated dependencies [7fe0b62]
- Updated dependencies [206f77c]
- Updated dependencies [e57d7a9]
- Updated dependencies [552d4fc]
- Updated dependencies [241691a]
- Updated dependencies [7ba9d98]
- Updated dependencies [4f8619b]
- Updated dependencies [4f8619b]
- Updated dependencies [fb94e87]
- Updated dependencies [2ab2678]
- Updated dependencies [ea29790]
- Updated dependencies [c62a3d3]
- Updated dependencies [67cb364]
- Updated dependencies [f9427e6]
- Updated dependencies [02f9570]
- Updated dependencies [368fb5f]
- Updated dependencies [dd7e196]
- Updated dependencies [8ec6662]
- Updated dependencies [963f8fd]
- Updated dependencies [ba59515]
- Updated dependencies [7a75fd1]
- Updated dependencies [e063817]
- Updated dependencies [de71f7d]
- Updated dependencies [b2d7ddb]
- Updated dependencies [87d7436]
- Updated dependencies [ae7d97c]
- Updated dependencies [95ca540]
- Updated dependencies [8d7296a]
- Updated dependencies [d6f8aac]
- Updated dependencies [1f05956]
- Updated dependencies [c4f5447]
- Updated dependencies [c4f5447]
- Updated dependencies [9566a40]
- Updated dependencies [129da4b]
- Updated dependencies [cd410a7]
- Updated dependencies [29f3da2]
- Updated dependencies [b70bc7f]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [a06c164]
- Updated dependencies [9e8b91e]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [4c6e74f]
- Updated dependencies [34b8a3f]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [e7383b3]
- Updated dependencies [e7383b3]
- Updated dependencies [1fe6cab]
- Updated dependencies [0481f49]
- Updated dependencies [b8bb2d4]
- Updated dependencies [6276cc6]
- Updated dependencies [6276cc6]
- Updated dependencies [677a841]
- Updated dependencies [b8bb2d4]
- Updated dependencies [cafdd8c]
- Updated dependencies [969aab0]
- Updated dependencies [61c9926]
- Updated dependencies [09dcf56]
- Updated dependencies [5024537]
- Updated dependencies [7489853]
- Updated dependencies [a24bc4e]
- Updated dependencies [8d5e1f9]
- Updated dependencies [a94c342]
- Updated dependencies [85bd4fb]
- Updated dependencies [7cd52a0]
- Updated dependencies [2f7a43c]
- Updated dependencies [a0d7dfc]
- Updated dependencies [7d77794]
- Updated dependencies [a5c1865]
- Updated dependencies [0d977b8]
- Updated dependencies [6494d25]
- Updated dependencies [30bf620]
- Updated dependencies [41f0773]
- Updated dependencies [0c18df0]
- Updated dependencies [c4783b4]
- Updated dependencies [edcb456]
- Updated dependencies [f2b94bc]
- Updated dependencies [4198fea]
- Updated dependencies [0ac8104]
- Updated dependencies [475c725]
- Updated dependencies [adca5ed]
- Updated dependencies [793ac72]
- Updated dependencies [c7db707]
- Updated dependencies [ca65c7b]
- Updated dependencies [987dd51]
- Updated dependencies [812c469]
- Updated dependencies [f71667e]
- Updated dependencies [12816b7]
- Updated dependencies [5b8e066]
- Updated dependencies [087e02c]
- Updated dependencies [abdc064]
- Updated dependencies [413e38c]
- Updated dependencies [55fd480]
- Updated dependencies [aec0cec]
- Updated dependencies [3e39fea]
- Updated dependencies [eb070dc]
- Updated dependencies [42ec713]
- Updated dependencies [a9b8fbb]
- Updated dependencies [73f1cf1]
- Updated dependencies [cbc7e4b]
- Updated dependencies [0d0c238]
- Updated dependencies [5354da3]
- Updated dependencies [787ca7b]
- Updated dependencies [721585e]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/routing@2.0.0
  - @weasel-js/core@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/ui-input@2.0.0
  - @weasel-js/gestures@2.0.0
  - @weasel-js/text@2.0.0
  - @weasel-js/ui-logic@2.0.0
  - @weasel-js/theme@2.0.0
  - @weasel-js/font@2.0.0
  - @weasel-js/loupe@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/icons@2.0.0
  - @weasel-js/menu@2.0.0

## 1.19.1

### Minor Changes

- 7edab52: A HUD loupe follows the pointer through the HUD's own canvas entry, which now carries `loupe.aim` and `loupe.leave`.
  
  `createLoupe` adds no pointer listeners of its own; the entry from `createHudContribution` / `useHudContribution` drives every loupe on the HUD attached to its canvas. A canvas that attaches a HUD without installing that entry gets a loupe that no longer follows the pointer.
  
  <!-- entry: api behavior -->
- 8763373: A hud menu's number rows write their value in the browser's locale, as a `@weasel-js/ui` number field beside them would: `2,5` in German.
  
  `attachMenuHost` and `createMenuWidget` take a `locale` option to name another, and `menuNumberText(value, entry, locale)` takes one as a third argument, `en-US` by default.
  
  <!-- entry: api behavior -->

### Patch Changes

- db4b915: A screen reader hears the focused HUD widget's new name when it changes, such as a button whose label goes from Play to Pause.
  
  <!-- entry: fix -->
- e0a59af: A HUD keeps widgets added while it is detached and shows them when attached again, so they survive StrictMode.
  
  <!-- entry: fix behavior -->
- c386d19: On a Mac, a HUD menu's text row takes Ctrl+Y and Ctrl+T. Ctrl+Y enters what Ctrl+K last cut from any of the menu's text rows, and Ctrl+T swaps the two characters around the caret.
  
  <!-- entry: fix -->
- 01ed670: A HUD menu's text row takes a Mac's Ctrl text-editing keys, and selects all on Cmd+A only. Ctrl+A and Ctrl+E go to the line's start and end, Ctrl+B and Ctrl+F move a character, Ctrl+H and Ctrl+D delete one, and Ctrl+K cuts to the end.
  
  <!-- entry: fix -->
- 5331cd4: A HUD detached before its default font finishes loading no longer asks the canvas it left for a redraw.
  
  <!-- entry: fix -->
- eaa4863: Mod+A selects everything typed into a HUD menu's text row on a non-Latin keyboard layout.
  
  <!-- entry: fix -->
- 687501a: On a canvas an ancestor transform scales, a press focuses the widget under it and the text input sits over the widget being edited.
  
  <!-- entry: fix -->
- Updated dependencies [c91c39c]
- Updated dependencies [d65a34b]
- Updated dependencies [5159b4f]
- Updated dependencies [c93b396]
- Updated dependencies [687501a]
- Updated dependencies [3e8a149]
- Updated dependencies [b1fdbf3]
- Updated dependencies [687501a]
- Updated dependencies [de8f829]
- Updated dependencies [e8de9c3]
- Updated dependencies [e17dbd6]
- Updated dependencies [2bb5cde]
- Updated dependencies [1f42c0c]
- Updated dependencies [34e40b2]
- Updated dependencies [d9a7171]
- Updated dependencies [f0ef9ba]
- Updated dependencies [9b03a7b]
- Updated dependencies [e17dbd6]
- Updated dependencies [a2627b8]
- Updated dependencies [2a32658]
- Updated dependencies [dbbca9f]
- Updated dependencies [3cd42d9]
- Updated dependencies [913a468]
- Updated dependencies [eb6276d]
- Updated dependencies [34dfc04]
- Updated dependencies [ef4ff01]
- Updated dependencies [5e0f965]
- Updated dependencies [c3c9f05]
- Updated dependencies [7f2951f]
- Updated dependencies [a760b7b]
- Updated dependencies [d11f1df]
- Updated dependencies [baa3137]
- Updated dependencies [c12b7a7]
- Updated dependencies [1ba8505]
- Updated dependencies [500c153]
- Updated dependencies [661582d]
- Updated dependencies [5b509a7]
- Updated dependencies [c3c9f05]
- Updated dependencies [73bdfc7]
- Updated dependencies [b39b992]
- Updated dependencies [b39b992]
- Updated dependencies [8ea61a3]
- Updated dependencies [59a1c5f]
- Updated dependencies [5c1d019]
- Updated dependencies [f0946c4]
- Updated dependencies [1f55652]
- Updated dependencies [d3a8b36]
- Updated dependencies [635431c]
- Updated dependencies [60d4ba5]
- Updated dependencies [f6a2555]
- Updated dependencies [9a0d9d1]
- Updated dependencies [e45b7e4]
- Updated dependencies [9bd6635]
- Updated dependencies [2a03672]
- Updated dependencies [7036750]
- Updated dependencies [08dd689]
- Updated dependencies [58298fa]
- Updated dependencies [71c3f85]
- Updated dependencies [58309aa]
- Updated dependencies [8763373]
- Updated dependencies [7e954c5]
- Updated dependencies [5159b4f]
- Updated dependencies [403fd51]
- Updated dependencies [72e6d28]
- Updated dependencies [0a483ad]
- Updated dependencies [8cd600b]
- Updated dependencies [57c0cf0]
- Updated dependencies [f58d2be]
- Updated dependencies [216d193]
- Updated dependencies [1691dec]
- Updated dependencies [e20a471]
- Updated dependencies [b62d643]
- Updated dependencies [36b51a0]
- Updated dependencies [ce1f1a7]
- Updated dependencies [e0e1f22]
- Updated dependencies [0cbbb94]
- Updated dependencies [8562ebe]
- Updated dependencies [6d1a52e]
- Updated dependencies [ca3a89a]
- Updated dependencies [5461e84]
- Updated dependencies [5c64825]
- Updated dependencies [8941d77]
- Updated dependencies [f611d11]
- Updated dependencies [e6959cc]
- Updated dependencies [59485d4]
- Updated dependencies [141697f]
- Updated dependencies [28404b3]
- Updated dependencies [b4e8f97]
- Updated dependencies [d40d869]
- Updated dependencies [3fd5c6f]
- Updated dependencies [250c105]
- Updated dependencies [a09ed24]
- Updated dependencies [8562ebe]
- Updated dependencies [72e6d28]
- Updated dependencies [16900c1]
- Updated dependencies [98243b2]
- Updated dependencies [184acd6]
  - @weasel-js/core@1.19.1
  - @weasel-js/ui-input@1.19.1
  - @weasel-js/font@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/gestures@1.19.1
  - @weasel-js/menu@1.19.1
  - @weasel-js/loupe@1.19.1
  - @weasel-js/paint@1.19.1
  - @weasel-js/registry@1.19.1
  - @weasel-js/ui-logic@1.19.1
  - @weasel-js/theme@1.19.1
  - @weasel-js/icons@1.19.1

## 1.19.0

### Patch Changes

- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- 56e374e: `Hud.add` leaves a widget already in the HUD where it is, so adding it twice no longer draws it twice. `remove` then takes it out whole.
  
  <!-- entry: fix -->
- c40e88c: A HUD button reports each press, hover and leave to the listeners it held when the report began. A listener that throws no longer stops the others hearing it or leaves the button drawn pressed; one that removes and re-adds itself while heard is not called again, and one added mid-report waits for the next.
  
  <!-- entry: fix -->
- bdc5283: A HUD menu's text row moves and deletes by grapheme cluster, so the caret never lands inside an emoji or between a letter and its mark. The arrows, Backspace, Delete and a click all work this way; offsets stay code-point offsets.
  
  <!-- entry: fix -->
- 80a52ef: A HUD menu color swatch that is not a hex color, such as `red`, reads checked only when it is the color the row holds.
  
  <!-- entry: rank=-5 fix visual -->
- 9a6ff1e: A HUD stops passing a focus report on once a listener has moved focus past it, so later listeners hear only the newer focus. `attachMenuHost` keeps open a menu a focus listener just opened, and the live region, the accessibility mirror and the text input follow the widget that holds focus.
  
  <!-- entry: fix -->
- 2ad3857: An `inset` box-shadow whose spread reaches past the middle of the box covers the whole box, as CSS draws it.
  
  <!-- entry: rank=-5 fix visual -->
- c980c28: Detaching `attachMenuHost` while a menu is open gives focus back to the widget that held it before the menu opened, as closing the menu does.
  
  <!-- entry: rank=-5 fix -->
- c785eff: A HUD's accessibility mirror gives every node a unique id, so `aria-activedescendant` no longer names the wrong row when keys contain `-`.
  
  <!-- entry: fix -->
- 9cb19bc: A HUD menu's text row accepts a key that is a grapheme cluster of several code points, such as an emoji with a skin tone. Moving or deleting by a word in it stops at a cluster boundary.
  
  <!-- entry: fix -->
- ed204a2: `createRect`, `createImage` and `createButton` refuse a width or height of `NaN`, as they refuse zero or negative ones.
  
  <!-- entry: rank=-5 fix -->
- 57e4d05: A HUD window drag canceled where it began reports no move or resize and leaves its frame unchanged.
  
  <!-- entry: rank=-5 fix -->
- c7dc1f3: A HUD window ignores a drag's move to a point that is not finite, and reports no content click for a release at one.
  
  <!-- entry: rank=-5 fix -->
- 6c0bec5: A HUD window's `zoneAt` and `hitTest` treat a point that is not finite as outside the window, so a press there starts no drag.
  
  <!-- entry: rank=-5 fix -->
- ebab03f: A shadow's spread rounds corners as CSS `box-shadow` does, so a square box casts a square shadow.
  
  This holds for `dropShadowLayers`, `dropShadowCommand` and a HUD's inset shadow. The rule is exported as `spreadRadius` from `@weasel-js/renderer` and `@weasel-js/core/renderer`.
  
  <!-- entry: fix visual api -->
- 12f254e: A text node with a `background` can draw an `edge` and a `shadow`, and sticky notes have both by default.
  
  `edge` (`{ width, shade }`) is a rule just inside the box in the background's color mixed toward black, keeping the background's hue when it changes; `shadow` (`{ x, y, blur, alpha }`) draws under it. `textFrameOf` describes the frame once, and the canvas painter and the SVG export both draw from it. The renderer's new `dropShadowLayers` and `dropShadowCommand` build a shadow as stacked translucent shapes with no blur pass, and hud's `box-shadow` now draws through them.
  
  <!-- entry: rank=10 new api visual -->
- Updated dependencies [0896b71]
- Updated dependencies [aaeec8d]
- Updated dependencies [bbfb059]
- Updated dependencies [93ed93d]
- Updated dependencies [65ee9a0]
- Updated dependencies [3932826]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [6ff27f5]
- Updated dependencies [b5303e3]
- Updated dependencies [b1309b2]
- Updated dependencies [b5303e3]
- Updated dependencies [b5303e3]
- Updated dependencies [4977d31]
- Updated dependencies [2cc9303]
- Updated dependencies [b1309b2]
- Updated dependencies [ca65cf7]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [0d828ef]
- Updated dependencies [056d901]
- Updated dependencies [a5c9cf0]
- Updated dependencies [0717d38]
- Updated dependencies [0dd9f6e]
- Updated dependencies [88147f8]
- Updated dependencies [e97950f]
- Updated dependencies [874d96f]
- Updated dependencies [1b65290]
- Updated dependencies [309adac]
- Updated dependencies [0a8d096]
- Updated dependencies [4355423]
- Updated dependencies [9ce04e0]
- Updated dependencies [5bd979f]
- Updated dependencies [ca98945]
- Updated dependencies [b0e09ef]
- Updated dependencies [9975edb]
- Updated dependencies [88b4697]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [c913ef0]
- Updated dependencies [3feac74]
- Updated dependencies [b8ea958]
- Updated dependencies [b8ea958]
- Updated dependencies [a98d4ee]
- Updated dependencies [a74983a]
- Updated dependencies [3b3289a]
- Updated dependencies [fbb67d5]
- Updated dependencies [68383ed]
- Updated dependencies [a547bff]
- Updated dependencies [a43fd34]
- Updated dependencies [d83feb6]
- Updated dependencies [14398f2]
- Updated dependencies [98a2b04]
- Updated dependencies [39c0d34]
- Updated dependencies [f94df0d]
- Updated dependencies [b1309b2]
- Updated dependencies [63edf95]
- Updated dependencies [7620d78]
- Updated dependencies [5f06b1f]
- Updated dependencies [84e0536]
- Updated dependencies [994f696]
- Updated dependencies [994f696]
- Updated dependencies [994f696]
- Updated dependencies [b8ea958]
- Updated dependencies [1fc9a81]
- Updated dependencies [8c040fd]
- Updated dependencies [e913291]
- Updated dependencies [44999ca]
- Updated dependencies [337b676]
- Updated dependencies [020f69a]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [faaeb54]
- Updated dependencies [0e8df4d]
- Updated dependencies [adc2756]
- Updated dependencies [4be628a]
- Updated dependencies [7a7c2ef]
- Updated dependencies [b62813d]
- Updated dependencies [fef31b7]
- Updated dependencies [2bde466]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f137f48]
- Updated dependencies [f0c159d]
- Updated dependencies [caffe33]
- Updated dependencies [18122f9]
- Updated dependencies [4bbda04]
- Updated dependencies [886642a]
- Updated dependencies [a1911f5]
- Updated dependencies [b1309b2]
- Updated dependencies [7b9e651]
- Updated dependencies [efac12a]
- Updated dependencies [ebab03f]
- Updated dependencies [92adc08]
- Updated dependencies [0a82772]
- Updated dependencies [eaff448]
- Updated dependencies [20c4979]
- Updated dependencies [acba0d3]
- Updated dependencies [436e3d2]
- Updated dependencies [caffe33]
- Updated dependencies [6bd1b2b]
- Updated dependencies [025711f]
- Updated dependencies [65ae35d]
- Updated dependencies [44aa42f]
- Updated dependencies [a612a95]
- Updated dependencies [12f254e]
- Updated dependencies [0866208]
- Updated dependencies [96bbb4a]
- Updated dependencies [33633eb]
- Updated dependencies [8e8a341]
- Updated dependencies [ac2ab9d]
- Updated dependencies [c089fd1]
- Updated dependencies [b7f10eb]
- Updated dependencies [355a332]
- Updated dependencies [ada22ef]
- Updated dependencies [1379dff]
- Updated dependencies [b4f5abf]
- Updated dependencies [3c2cddd]
- Updated dependencies [263aa62]
- Updated dependencies [9f52075]
- Updated dependencies [aa35a8f]
- Updated dependencies [2c54d23]
- Updated dependencies [1167180]
- Updated dependencies [1b24a9a]
- Updated dependencies [db86b0c]
- Updated dependencies [fa2b6a2]
- Updated dependencies [37e0907]
- Updated dependencies [f7e4000]
- Updated dependencies [9334505]
- Updated dependencies [fcd1616]
- Updated dependencies [54b81ce]
- Updated dependencies [3643214]
- Updated dependencies [b8ea958]
- Updated dependencies [10199c0]
- Updated dependencies [b1309b2]
- Updated dependencies [4e68e7c]
- Updated dependencies [644c5c7]
- Updated dependencies [521cab5]
- Updated dependencies [8936d41]
- Updated dependencies [8936d41]
- Updated dependencies [218974c]
- Updated dependencies [8936d41]
- Updated dependencies [7b56e88]
- Updated dependencies [eace261]
- Updated dependencies [644c5c7]
- Updated dependencies [279a193]
- Updated dependencies [521cab5]
- Updated dependencies [76da952]
- Updated dependencies [228d835]
- Updated dependencies [521cab5]
- Updated dependencies [e198aad]
- Updated dependencies [7dd964d]
- Updated dependencies [b80eae4]
- Updated dependencies [b1309b2]
- Updated dependencies [73fd11f]
- Updated dependencies [30c0e8e]
- Updated dependencies [038a0da]
- Updated dependencies [38223ed]
- Updated dependencies [0a6a876]
- Updated dependencies [faaeb54]
  - @weasel-js/core@1.19.0
  - @weasel-js/geom@1.19.0
  - @weasel-js/ui-input@1.19.0
  - @weasel-js/ui-logic@1.19.0
  - @weasel-js/gestures@1.19.0
  - @weasel-js/font@1.19.0
  - @weasel-js/icons@1.19.0
  - @weasel-js/theme@1.19.0
  - @weasel-js/loupe@1.19.0
  - @weasel-js/menu@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- Updated dependencies [7fff1b9]
- Updated dependencies [8048831]
- Updated dependencies [e4b64b6]
- Updated dependencies [895ed9b]
- Updated dependencies [1549044]
- Updated dependencies [6a72bc3]
- Updated dependencies [0c77d00]
- Updated dependencies [fc38c90]
- Updated dependencies [19c6682]
- Updated dependencies [91b9542]
- Updated dependencies [389a7f9]
- Updated dependencies [7457319]
- Updated dependencies [b57c3e3]
- Updated dependencies [0e5661d]
- Updated dependencies [707636a]
- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [be6244b]
- Updated dependencies [d16f1ca]
- Updated dependencies [cd61bfa]
- Updated dependencies [d373a31]
- Updated dependencies [07205dd]
- Updated dependencies [5d2451b]
- Updated dependencies [800c96b]
- Updated dependencies [8d97dd3]
  - @weasel-js/theme@1.18.2
  - @weasel-js/core@1.18.2
  - @weasel-js/ui-logic@1.18.2
  - @weasel-js/gestures@1.18.2
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/loupe@1.18.2
  - @weasel-js/menu@1.18.2
  - @weasel-js/font@1.18.2
  - @weasel-js/icons@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- 7a33153: Describe and grade actions in data, and give each variant its own state
  
  - An action takes a `description`, which a toolbar button reads as its tooltip, and a menu row and a palette row as their hint, and a `grade` (`'danger'` for one that destroys something), which a menu row and a palette row draw in their grade's color and a toolbar button shows while pointed at. A variant may set its own of either, and its own `shortcut` text; each falls back to the action's. `ActionItem` carries all three, resolved.
  - `enabled` is handed the params a run would get as its fourth argument, and `active` as its second, so the variants of one action can each be pressed or unavailable on their own: align left pressed while right is not, Bring Forward unavailable at the top of the stack. Bars, menus and the command palette ask once per variant, and the dispatcher hands the gate a binding's `opts.params`, so a key for one variant runs only when that variant can. An action that ignores the new argument behaves as before.
  - `useCommand` takes `shortcut`, `preview`, `settings`, `description` and `grade`, and hands its `enabled` and `active` the params asked about. `CommandSettings` is an `ActionSettings` whose `read` takes no deps.
  - `@weasel-js/menu`: an item and a submenu row take `description` and `grade` (`MenuGrade`, the theme's `Grade`), and a submenu, number, color and text row take `disabledReason`. ui's menu rows show a reason or a description in their tip and as their accessible description; hud's canvas menus draw a graded row's label in its color and describe a row to assistive tech the same way. `HudAccessibleNode` takes a `description`, mirrored as `aria-description`.
  - `BarActionButton` takes a `grade`, and `useLeafAction` answers a `description` (the leaf's, else the action's) and a `grade`.
- 21957cc: Fixes from a bug audit of the storage, loupe, P-touch, hud and labkit packages.
  
  - `createIndexedDbAdapter` now creates its `store` in a database that already exists without it, by upgrading the database one version, so two adapters can keep separate stores in one database (the default `'weasel'` included). It also opens a database some other code has taken past version 1, which used to fail with a `VersionError` and leave every read and write rejected. The upgrade waits, as any IndexedDB upgrade does, until other connections to the database close; this adapter's own connections close for it.
  - A captured `CanvasSource` read after its canvas grew answers `null` for a point past the last captured frame, instead of the pixel the previous read left behind.
  - `writeLbx` and `sceneToLbx` place `lbxObjects` inside a rect clip whose width or height is negative, which they used to skip as cut by the clip.
  - A loupe aimed where nothing is drawn now reports no color: `color` becomes `null` and `onColorChange` is called with `null`, where it used to keep showing the last color it read. Its readout then matches what an eyedropper click there takes, which is nothing. Breaking for TypeScript callers: `onColorChange` is typed `(hex: string | null) => void` on `createLoupeModel`, hud's `createLoupe` and `LoupeEvents`, and labkit's loupe options, so a handler typed for `string` alone needs widening.
- 112f6bb: Name an icon with a mark in data
  
  - Every field that names an icon takes an `IconSpec`: a ref, or `{ name, mark }` for a subject with a mark set in its corner. That covers an action's and a variant's `icon`, a tool's `presentation.icon`, `useCommand`'s, a pref's and a group's, labkit's chrome, tool and builder items, path-tools' stroke-click tools, diagram stencils and types, forge globals, paint kinds, `SelectionPanel` sections, and `Bar`'s and `ActionBar`'s icons. A bare ref still works everywhere one did.
  - `@weasel-js/icons` exports `IconSpec`, `iconParts`, `iconSpecRefs` and `toIconSpec`, which reads a spec from JSON. It also exports `markLayers`, `ICON_SLOTS`, `ICON_FRAME` and `ICON_STROKE`, the slot geometry `<Icon mark>` used to keep in ui, so every renderer sets a mark the same way.
  - `<Icon name>` takes a spec, and its `mark` prop replaces the spec's. `resolveIcon` and `actionIcon` draw a spec's mark.
  - hud's canvas menus draw a row's mark, cutting the subject around it. `iconCommands(icons, spec, at)` is exported beside `glyphCommands`.
  - The schema editor's icon field picks a mark from the `Marks` group and writes `{ name, mark }`.
  - Code reading a field that was `IconRef` and is now `IconSpec` should read its refs with `iconSpecRefs` rather than assume a string. The devtools snapshot writes a spec's icon as `name + mark`.
  - The boolean crop glyph no longer uses a `clipPath`, which hud's canvas renderer skipped, drawing the whole disc filled.
- Updated dependencies [7a33153]
- Updated dependencies [f2a1845]
- Updated dependencies [21957cc]
- Updated dependencies [c9fb4d6]
- Updated dependencies [7537af5]
- Updated dependencies [f4d2261]
- Updated dependencies [112f6bb]
- Updated dependencies [860ab3b]
  - @weasel-js/menu@1.18.1
  - @weasel-js/core@1.18.1
  - @weasel-js/loupe@1.18.1
  - @weasel-js/font@1.18.1
  - @weasel-js/icons@1.18.1
  - @weasel-js/gestures@1.18.1
  - @weasel-js/theme@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/registry@1.18.1
  - @weasel-js/ui-logic@1.18.1

## 1.18.0

### Patch Changes

- e63dd06: Fix gaps in guides' grid, guide and layout helpers, and correct hud docs.
  
  - `createGuidesLayer` now dashes guide lines with its `dash` option, which it used to accept and ignore.
  - `pointToGridCell` reads a region with no frame through `origin`, as `gridSnapSource` snaps it, instead of from world zero.
  - `useGridCellHover` clears its cell when disabled mid-hover, so a highlight layer no longer keeps drawing the last cell.
  - `snapPoint`'s grid pattern offers no points for a zero `gridSpacing` instead of never returning.
  - `TextOptions` no longer claims a text widget's bounds follow from its string: they are `fontSize` tall and 0 wide.
- 56e54c0: Fix three gaps in guides, menus and the HUD menu.
  
  - Moving a placed guide off the rulers now snaps to the edges and centers of the top-level nodes, as placing a new one does. `alignmentSnapSource` took the guide's id as a node whose siblings to measure, and found none.
  - A menu access letter, or a typeahead key, outside the Basic Multilingual Plane (an emoji) is now read as one character.
  - A HUD menu's color picker checks the swatch the color holds at its current alpha, so the swatch just chosen shows checked after the alpha has changed.
  
  A list's typeahead counts a typed key by code point, as menus now do, so an emoji types and a repeated one cycles; `isOneChar` from `@weasel-js/ui-logic` is the one rule both use.
- 2455bb4: An eyedropper that samples exactly, as the loupe's complement.
  
  `@weasel-js/loupe`: `createSampler` reads an ordered stack of pixel sources and composites translucent
  layers source-over to the color a viewer sees, answering with a promise when a source does.
  `createEyedropperModel` sits beside `createLoupeModel`: `hover`, `pick` and `color`, and given a loupe,
  `hover` aims it. Breaking: `pixelHex` and `sourcePixel` are gone, folded into the sampler
  (`canvasPixelSource`, and `rgbaHex` in `@weasel-js/paint`), and `CanvasSource.sample` is now `pixel`,
  answering RGBA bytes rather than a hex.
  
  `@weasel-js/core`: a `colorAt` dep (screen point to color), which `<SceneCanvas>` sources by redrawing
  its document layers offscreen around the point — never the selection handles or other chrome over
  them. `sampleLayers` names those layers. `useEyedropperTool` samples pixels through it when given no
  `colorOf`, which is now optional. The canvas readback hud's loupe used (`createCanvasReader`,
  `readGl`, `regionOnCanvas`, `regionAround`) moves to core, beside `createLayerSampler`,
  `planLayerSample` and `RasterSession.renderCommands`.
  
  `@weasel-js/hud`: `createLoupe` in vector mode with a `source` reports the color of those layers, not
  the presented canvas.
  
  `@weasel-js/labkit`: `sampleStack` is replaced by `stackSources` over the engine sampler, which reads
  WebGL layers and composites translucent ones. A trial offers an Eyedropper toggle beside its loupe
  toggle, and one readout of the color picked whose press copies it.
- Updated dependencies [4161bcd]
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [c7e8680]
- Updated dependencies [26e836e]
- Updated dependencies [c148384]
- Updated dependencies [206b78d]
- Updated dependencies [e405e70]
- Updated dependencies [a78c393]
- Updated dependencies [c02f028]
- Updated dependencies [0f72734]
- Updated dependencies [5c6d898]
- Updated dependencies [cfe8a8a]
- Updated dependencies [082fa2f]
- Updated dependencies [324322e]
- Updated dependencies [b93c1dd]
- Updated dependencies [7e83b0f]
- Updated dependencies [12c538a]
- Updated dependencies [5f9b5d0]
- Updated dependencies [d83476e]
- Updated dependencies [14aa7a8]
- Updated dependencies [b53a3ef]
- Updated dependencies [67d207f]
- Updated dependencies [bdf1a62]
- Updated dependencies [b616cad]
- Updated dependencies [89b2c65]
- Updated dependencies [9b7e5c7]
- Updated dependencies [27d8adb]
- Updated dependencies [56e54c0]
- Updated dependencies [02eb957]
- Updated dependencies [5dbf225]
- Updated dependencies [229d0e7]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
- Updated dependencies [69988f1]
- Updated dependencies [8c39a05]
- Updated dependencies [b470ff1]
- Updated dependencies [e3ce292]
- Updated dependencies [a1f2242]
- Updated dependencies [a287c54]
  - @weasel-js/core@1.18.0
  - @weasel-js/paint@1.18.0
  - @weasel-js/geom@1.18.0
  - @weasel-js/font@1.18.0
  - @weasel-js/theme@1.18.0
  - @weasel-js/gestures@1.18.0
  - @weasel-js/icons@1.18.0
  - @weasel-js/registry@1.18.0
  - @weasel-js/ui-logic@1.18.0
  - @weasel-js/loupe@1.18.0
  - @weasel-js/menu@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [f9e1b14]
- Updated dependencies [5bda052]
- Updated dependencies [778f26d]
- Updated dependencies [49cd9bb]
- Updated dependencies [13c6f66]
- Updated dependencies [778f26d]
- Updated dependencies [56446ad]
  - @weasel-js/core@1.17.3
  - @weasel-js/menu@1.17.3
  - @weasel-js/gestures@1.17.3
  - @weasel-js/geom@1.17.3
  - @weasel-js/loupe@1.17.3
  - @weasel-js/ui-logic@1.17.3
  - @weasel-js/font@1.17.3
  - @weasel-js/icons@1.17.3
  - @weasel-js/paint@1.17.3
  - @weasel-js/registry@1.17.3
  - @weasel-js/theme@1.17.3

## 1.17.2

### Patch Changes

- Updated dependencies [d15e917]
- Updated dependencies [32e0dd5]
- Updated dependencies [3dfa153]
- Updated dependencies [36a16c0]
- Updated dependencies [2e4ad49]
- Updated dependencies [883dfcd]
- Updated dependencies [54dc458]
- Updated dependencies [dd926dc]
- Updated dependencies [cda0a20]
- Updated dependencies [fd664e3]
- Updated dependencies [d162fbb]
- Updated dependencies [f15f881]
- Updated dependencies [1dda7c2]
- Updated dependencies [d08837f]
- Updated dependencies [35c291a]
- Updated dependencies [019b877]
- Updated dependencies [47679f8]
- Updated dependencies [e13e539]
- Updated dependencies [2121adb]
- Updated dependencies [b81f560]
- Updated dependencies [060b0ee]
- Updated dependencies [05acca8]
- Updated dependencies [caf38d2]
- Updated dependencies [33c0cbd]
- Updated dependencies [90024bc]
- Updated dependencies [3c8c5af]
- Updated dependencies [cd0738d]
- Updated dependencies [8c4bf4d]
- Updated dependencies [c7dae1d]
- Updated dependencies [c2a7267]
- Updated dependencies [26187c9]
- Updated dependencies [03f87f4]
- Updated dependencies [2af51ff]
  - @weasel-js/core@1.17.2
  - @weasel-js/paint@1.17.2
  - @weasel-js/geom@1.17.2
  - @weasel-js/loupe@1.17.2
  - @weasel-js/menu@1.17.2
  - @weasel-js/ui-logic@1.17.2
  - @weasel-js/theme@1.17.2
  - @weasel-js/gestures@1.17.2
  - @weasel-js/font@1.17.2
  - @weasel-js/icons@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- Updated dependencies [f45b9b5]
- Updated dependencies [629d02b]
  - @weasel-js/core@1.17.1
  - @weasel-js/loupe@1.17.1
  - @weasel-js/font@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/gestures@1.17.1
  - @weasel-js/icons@1.17.1
  - @weasel-js/menu@1.17.1
  - @weasel-js/paint@1.17.1
  - @weasel-js/registry@1.17.1
  - @weasel-js/theme@1.17.1
  - @weasel-js/ui-logic@1.17.1

## 1.17.0

### Patch Changes

- 7537b86: A window drag that was canceled put the window back where the drag started without telling `onMove` or `onResize`, so a consumer tracking its bounds kept the dragged ones. A pixel-mode loupe resized and then canceled kept a readback sized for the dragged lens, stretched to the wrong magnification until the aim next moved. The restored bounds now go through the same callback the drag used.
- aedd380: `pixelHex` turns an RGBA pixel's bytes into the `#rrggbb` a loupe reports, or `null` for a fully transparent one. A canvas source and the HUD loupe both report colors through it, where each had its own copy.
- 84a8be0: `renderer.readPixels(rect)` reads back what the canvas's last frame left inside a rect of device pixels counted from its top-left, as premultiplied RGBA with rows top-down, on either backend. `readPixelsSync` answers at once on WebGL and throws on WebGPU. A WebGPU canvas keeps its last frame for this, as a WebGL canvas's preserved drawing buffer does. Core's `readCanvasPixels(canvas, rect)` reads a weasel canvas through whichever renderer paints it, and `canvasPaintsWith(canvas)` says which backend that is.
  
  The loupe's pixel mode works on WebGPU canvases: it reads its region through `readCanvasPixels`, and answers the color under the aim from that region.
  
  A WGSL program's uniform struct is laid out by WGSL's own rules, so where the browser has `uniform_buffer_standard_layout` an `array<vec2f, N>` or `array<f32, N>` member gets its real 8- or 4-byte stride rather than 16. Where it lacks the feature, a uniform struct that breaks the stricter uniform rules is refused when the program is built, naming the member, rather than drawing from misplaced values.
- Updated dependencies [d28ff77]
- Updated dependencies [217246e]
- Updated dependencies [a161c0b]
- Updated dependencies [34f7531]
- Updated dependencies [bf27898]
- Updated dependencies [533bb6a]
- Updated dependencies [436da9e]
- Updated dependencies [3c517d9]
- Updated dependencies [7e3d359]
- Updated dependencies [6539d70]
- Updated dependencies [c5f7685]
- Updated dependencies [7c26f2b]
- Updated dependencies [ce7e8b5]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [d5cc782]
- Updated dependencies [ee9bc7f]
- Updated dependencies [0af766f]
- Updated dependencies [52fd33e]
- Updated dependencies [aedd380]
- Updated dependencies [e989ef7]
- Updated dependencies [5d66b8b]
- Updated dependencies [e6cf896]
- Updated dependencies [2ebc73f]
- Updated dependencies [b606ef9]
- Updated dependencies [8e888a9]
- Updated dependencies [5f43e16]
- Updated dependencies [71f0ad6]
- Updated dependencies [454e8e1]
- Updated dependencies [e78e03c]
- Updated dependencies [70113d3]
- Updated dependencies [e603f3f]
- Updated dependencies [34da47e]
- Updated dependencies [5491ac0]
- Updated dependencies [fed446b]
- Updated dependencies [ad2f2a3]
- Updated dependencies [d90931a]
- Updated dependencies [84a8be0]
- Updated dependencies [59ddef2]
- Updated dependencies [df080bc]
  - @weasel-js/core@1.17.0
  - @weasel-js/geom@1.17.0
  - @weasel-js/paint@1.17.0
  - @weasel-js/loupe@1.17.0
  - @weasel-js/menu@1.17.0
  - @weasel-js/theme@1.17.0
  - @weasel-js/font@1.17.0
  - @weasel-js/ui-logic@1.17.0
  - @weasel-js/gestures@1.17.0
  - @weasel-js/icons@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- Updated dependencies [65d2e7c]
- Updated dependencies [db1eb4e]
- Updated dependencies [944faa2]
- Updated dependencies [6c0b311]
- Updated dependencies [f6f69c8]
- Updated dependencies [8f2e1e1]
- Updated dependencies [12d3c17]
- Updated dependencies [6e3b081]
- Updated dependencies [847875c]
- Updated dependencies [12caf33]
- Updated dependencies [f285e56]
- Updated dependencies [6ecee1a]
  - @weasel-js/core@1.16.2
  - @weasel-js/geom@1.16.2
  - @weasel-js/loupe@1.16.2
  - @weasel-js/ui-logic@1.16.2
  - @weasel-js/menu@1.16.2
  - @weasel-js/gestures@1.16.2
  - @weasel-js/font@1.16.2
  - @weasel-js/icons@1.16.2
  - @weasel-js/paint@1.16.2
  - @weasel-js/registry@1.16.2
  - @weasel-js/theme@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [3afef45]
- Updated dependencies [071906a]
- Updated dependencies [214d5d5]
- Updated dependencies [9533421]
- Updated dependencies [6b9d157]
- Updated dependencies [603dbc3]
- Updated dependencies [5a2e82a]
- Updated dependencies [07a8387]
- Updated dependencies [72330bf]
- Updated dependencies [3905b08]
- Updated dependencies [25a1ff7]
- Updated dependencies [6b503a5]
- Updated dependencies
  - @weasel-js/geom@1.16.1
  - @weasel-js/core@1.16.1
  - @weasel-js/registry@1.16.1
  - @weasel-js/loupe@1.16.1
  - @weasel-js/ui-logic@1.16.1
  - @weasel-js/font@1.16.1
  - @weasel-js/icons@1.16.1
  - @weasel-js/menu@1.16.1
  - @weasel-js/theme@1.16.1
  - @weasel-js/gestures@1.16.1
  - @weasel-js/paint@1.16.1

## 1.16.0

### Patch Changes

- f9cfd00: Degree and radian conversions in these packages use geom's `DEG_TO_RAD` and `RAD_TO_DEG` instead of
  writing `Math.PI / 180` out by hand. Results are unchanged up to floating-point rounding.
- Updated dependencies [22451fd]
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/theme@1.16.0
  - @weasel-js/paint@1.16.0
  - @weasel-js/geom@1.16.0
  - @weasel-js/core@1.16.0
  - @weasel-js/loupe@1.16.0
  - @weasel-js/ui-logic@1.16.0
  - @weasel-js/menu@1.16.0
  - @weasel-js/gestures@1.16.0
  - @weasel-js/font@1.16.0
  - @weasel-js/icons@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- f1906a8: The rest of the kit's stores notify through registry's `createEmitter`: the entered group, the snap
  outcome, devtools roots and transports, kit settings, the menu host and menu controller, tool
  options, `RunSlots`, the seam preview, the HUD list, the effect runners, the symmetry controller,
  the devtools client, and forge's loupe and CSS-variable stores. A listener that throws is logged
  and no longer stops the others, and a listener unsubscribed mid-notify is no longer called; the
  menu host, `RunSlots` and the HUD list used to walk their live set. diagram, diagram-formats, menu,
  symmetry and devtools now depend on `@weasel-js/registry`.
  
  Structural comparisons that went through `JSON.stringify` use `deepEqual` instead, so key order no
  longer makes two equal values differ (theme baking, diagram export's style diffs, trial marks, path
  constraints, unit rows, toolbar dock drops). PrefSchemaEditor's three-way merge keeps
  `JSON.stringify`, because there a reordered key is an edit.
  
  New: `sameList(a, b, same?)` in `@weasel-js/registry`, whether two lists hold equal elements in
  order. `@weasel-js/react`'s `sameList` is now this function, and ui's `samePath` is an alias of it.
- Updated dependencies [946faff]
- Updated dependencies [507f539]
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [e804540]
- Updated dependencies [6544399]
- Updated dependencies [2f6b10d]
- Updated dependencies [5f6111b]
  - @weasel-js/core@1.15.2
  - @weasel-js/paint@1.15.2
  - @weasel-js/theme@1.15.2
  - @weasel-js/geom@1.15.2
  - @weasel-js/menu@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/ui-logic@1.15.2
  - @weasel-js/loupe@1.15.2
  - @weasel-js/gestures@1.15.2
  - @weasel-js/font@1.15.2
  - @weasel-js/icons@1.15.2

## 1.15.1

### Patch Changes

- 9b3270f: `useLoupe` from `@weasel-js/hud/react` keeps a canvas loupe to a React app's settings: pass the canvas
  ref, a `Hud` from `useHud`, the layers to magnify (or `null` to magnify the canvas's own stack, selection
  chrome included), `{ visible, mode, factor }`, and the color, pick, and
  close callbacks. It builds the lens once and follows later settings without rebuilding it, so the lens
  keeps its position and size. It was WeaselDraw's own hook.
- 8b52282: A measure/draw contract a control implements on every target it is drawn on: `HeadlessComponent`, whose `measure`
  is shared code reading the target's tokens and text metrics through a `MeasureEnv`, and whose `draw` is the
  target's own. `@weasel-js/ui-logic` adds `measureButton` and `measureRowList` with the parts and roles they lay out
  (`buttonParts`, `listMode`, `LIST_ROLES`), and `pressStep` for a press's hover and hold. ui's `Button` and
  `ItemList` implement it as `domButton` and `domItemList` (measure with `domMeasureEnv(el)`); the HUD's button and a
  new `list` widget (`hud.list`, ui's `ItemList`'s keyboard and listbox semantics) implement it as `hudButton` and
  `hudList` (`hudMeasureEnv`).
  
  The HUD button now lays its label out the way the DOM button does: centered, at the theme's `--wzl-font-size`
  rather than 13px when `fontSize` is not given, on a body rounded by `--wzl-button-radius` or a tenth of its height.
  It takes a `size` option. A HUD accessibility node can say `selected` and `multiselectable`.
- fa1c9a7: A menu item entry takes `radio: true`, and a menu draws it as a `menuitemradio` rather than a `menuitemcheckbox`. `resolveSchemaMenu` sets it on an enum's options, a union's variants and a field reference's choices, so screen readers hear them as one choice among several.
  `CommandPalette` shows an action's own `shortcut` text when it has one, before falling back to its bindings as keycaps.
  A `Dialog` in a contained portal opens from an enclosing `<DialogTrigger>` when it is given no `isOpen`.
  `CurveEditor` takes an `aria-label` and names its plot with it.
  A `Callout` keeps a `style` it is given alongside its stance, grade and tint, rather than losing it to them.
  `Callout`, `LastOperationPanel` and `DragGhost` draw their shadow from `--wzl-bevel-raised` when a theme sets it, as `Dialog` and the menu popovers do.
  `Button`'s busy spinner stops turning under `prefers-reduced-motion: reduce`.
  Breaking: `BarPopover`'s `isDisabled` prop is now `disabled`, as every other Bar part names it.
- Updated dependencies [d2110bc]
- Updated dependencies [424ba52]
- Updated dependencies [9515681]
- Updated dependencies [5e66a10]
- Updated dependencies [2992b55]
- Updated dependencies [3105d13]
- Updated dependencies [8ad43af]
- Updated dependencies [8b52282]
- Updated dependencies [120420a]
- Updated dependencies [e982d8a]
- Updated dependencies [156bcd0]
- Updated dependencies [fa1c9a7]
- Updated dependencies [13b0604]
  - @weasel-js/font@1.15.1
  - @weasel-js/core@1.15.1
  - @weasel-js/geom@1.15.1
  - @weasel-js/gestures@1.15.1
  - @weasel-js/ui-logic@1.15.1
  - @weasel-js/theme@1.15.1
  - @weasel-js/menu@1.15.1
  - @weasel-js/loupe@1.15.1
  - @weasel-js/icons@1.15.1
  - @weasel-js/paint@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 3f13a49: New `cachedFontVariant(family, weight, style)` in `@weasel-js/font` resolves a face as `resolveFontVariant` does,
  but hands back one frozen result per face for an exact match rather than a new object every call. Text layout,
  painting and run resolution now read faces through it, so a HUD readout rewritten every frame no longer
  allocates a result per label. `resolveFontVariant` still returns an object of the caller's own on every call.
- d25ad30: A runs array can now be refilled in place. `clearRuns(runs)` in `@weasel-js/text` forgets what the layout and
  paint caches hold for it while leaving it filed, `resolveRunsInto(out, runs, style)` resolves into an array the
  caller owns, rewriting each run object whose optional fields match, and `textCommandFromRunsInto(cmd, …)` in
  `@weasel-js/renderer` refills a text command and its runs. Core re-exports all three.
  
  A HUD text widget now keeps one command and one runs array for its life and refills them when its text, color
  or family changes, so a readout rewritten every frame no longer allocates a command, its runs, or a cache
  entry per label. What its `draw` returned shows the widget's current text rather than a snapshot of the
  text it had then.
- Updated dependencies [8461e7b]
- Updated dependencies [70a64a3]
- Updated dependencies [3f13a49]
- Updated dependencies [f77e789]
- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [e05ddd3]
- Updated dependencies [30bf607]
- Updated dependencies [0e60598]
- Updated dependencies [48b6c4c]
- Updated dependencies [a1cb281]
- Updated dependencies [c41c917]
- Updated dependencies [d25ad30]
- Updated dependencies [1de1aab]
- Updated dependencies [fce0494]
- Updated dependencies [f2e728e]
- Updated dependencies [746fab0]
  - @weasel-js/core@1.15.0
  - @weasel-js/font@1.15.0
  - @weasel-js/geom@1.15.0
  - @weasel-js/theme@1.15.0
  - @weasel-js/loupe@1.15.0
  - @weasel-js/headless@1.15.0
  - @weasel-js/menu@1.15.0
  - @weasel-js/gestures@1.15.0
  - @weasel-js/icons@1.15.0
  - @weasel-js/paint@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- c5cba19: Building a text command allocates less. `resolveRuns` sizes its result up front and builds each run with its fields in one literal, `textCommandFromRuns` resolves the style into a reused object through the new `resolveTextStyleInto`, and a HUD text widget keeps its fill and style objects while its color and font hold. Additive: `resolveTextStyleInto(out, style, paint, scale)` from `@weasel-js/text` writes what `resolveTextStyle` returns into `out`, clearing `script`, `lang` and `stroke` when the new resolution has none.
- Updated dependencies [012cae5]
- Updated dependencies [56f9771]
- Updated dependencies [ae38d2e]
- Updated dependencies [4bba14d]
- Updated dependencies [d05de93]
  - @weasel-js/core@1.14.2
  - @weasel-js/font@1.14.2
  - @weasel-js/registry@1.14.2
  - @weasel-js/loupe@1.14.2
  - @weasel-js/theme@1.14.2
  - @weasel-js/icons@1.14.2
  - @weasel-js/geom@1.14.2
  - @weasel-js/gestures@1.14.2
  - @weasel-js/headless@1.14.2
  - @weasel-js/menu@1.14.2
  - @weasel-js/paint@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/core@1.14.1
  - @weasel-js/font@1.14.1
  - @weasel-js/geom@1.14.1
  - @weasel-js/gestures@1.14.1
  - @weasel-js/headless@1.14.1
  - @weasel-js/icons@1.14.1
  - @weasel-js/loupe@1.14.1
  - @weasel-js/menu@1.14.1
  - @weasel-js/paint@1.14.1
  - @weasel-js/registry@1.14.1
  - @weasel-js/theme@1.14.1

## 1.14.0

### Patch Changes

- b142892: Add `attachMenuDismiss` to `@weasel-js/menu`: it closes a menu on a press or wheel outside it, on the window losing focus, and on a resize, attaching to any `Window`-like target and returning a detach. `press: false` leaves out the press listener, and `keepOnBlur` keeps the menu open through a blur. ui's `ContextMenuHost` and hud's `attachMenuHost` both dismiss through it.
  
  `normalizeHex` takes an optional form: `'rgb'` drops alpha, `'rgba'` always writes it (`ff` when none was named). `tryNormalizeHex` is the same, returning undefined where `normalizeHex` throws. hud's color row and ui's `ColorField` and `TokenPanel` read hex through them. hud's hex row now accepts `#rgba` shorthand, and `ColorField` shows a malformed `#` value as black rather than passing it to the color input.
  
  core's `toHex8`, `getAlpha01`, `withAlpha01` and `mergeAlphaFromPrev` read hex through `tryNormalizeHex` too. A malformed `#` value (`#xyz`, `#12345`) now comes back unchanged instead of expanded into an invalid 8-digit string, and `getAlpha01` reads 1 from one. `toHex8` now lowercases `#RRGGBB` as it already did every other hex form, and ignores surrounding whitespace.
- 1c046e3: Keyboard focus is one contract across the DOM and the HUD. `@weasel-js/headless` adds `FocusScope<T>` (the focused target, whether its ring shows, `focus`, `moveFocus`, `tabOrder`, `subscribeFocus`) and the `tabSort` and `tabStep` rules behind it. `Hud` now extends `FocusScope<Widget>`, and `HudFocusOptions` is an alias of `FocusScopeOptions`; its behavior is unchanged, and `@weasel-js/hud` now depends on `@weasel-js/headless`. `@weasel-js/ui` adds `domFocusScope(root)`, the same contract over the elements under `root`, with the browser's Tab order.
- b59380e: Holding a step chip on a `@weasel-js/hud` canvas menu's number row now repeats, as a `@weasel-js/ui` number field's steppers do: one step on the press, then after 400 ms one every 60 ms until release, until the pointer leaves the chip, or until the value reaches its bound. The step now comes on the press rather than the release. `attachMenuHost` and `createMenuWidget` take `repeat` to time it.
  
  `@weasel-js/headless` exports `createStepRepeat`, the hold-to-repeat both run, with `REPEAT_DELAY_MS`, `REPEAT_EVERY_MS`, and `Scheduler` / `timerScheduler` for the clock it runs on; `@weasel-js/menu`'s `MenuScheduler` is now that `Scheduler`. `@weasel-js/quantity` exports `canSpin(key, from, bounds)`, whether a spin key moves a value anywhere, which `menuNumberCanStep` and `UnitField`'s steppers both use. This adds API.
- ba998f9: `@weasel-js/headless` adds `editEnd`, the one rule for how a text field's edit ends: Enter and blur commit, Escape cancels, with options for an Escape that commits and for a multiline field that leaves Shift+Enter alone. hud's menu text rows, ui's `MenuTextValue` and `RenameField`, and text-dom's `useTextEdit` now read it; none of them behaves differently. `@weasel-js/text-dom` now depends on `@weasel-js/headless`.
- 045daf9: The HUD's render layer declares `deps`, which hold for as long as no widget would draw anything different: the same widgets in the same order, each with the same `hidden`, bounds and `deps`, under the same focus and canvas size. A canvas then reuses the layer's commands instead of asking every widget again, and once the layer is large enough for its retain policy, keeps its pixels instead of drawing its text again each frame. A showing widget that declares no `deps`, or paints `content` from the scene, still redraws the layer every frame.
- 7bb0c6e: A HUD menu's color row that has a `set` is now edited from the menu. It draws as a submenu with the color as a swatch in its icon column; the submenu holds one row per palette color, drawn as its swatch, which writes that color, then a `Hex` text row that writes a typed `#rgb`, `#rrggbb` or `#rrggbbaa`; the menu stays open through both. A row with `alpha` keeps its opacity when a swatch is picked. The palette comes from the new `palette` option on `createMenuWidget` and `attachMenuHost`, defaulting to the new `DEFAULT_MENU_PALETTE`. Adds API. A color row with no `set`, or disabled, still draws read-only.
- dfcc765: A HUD menu's text row puts the caret where the typed text is pressed, both when the press starts the edit and during it; a press over the row's label still starts the edit with the caret at the end. Alt+Left and Alt+Right move the caret by a word, and extend the selection by one with Shift held.
- a3a58c1: A HUD menu's text row now takes typed text. Enter on a highlighted text row, or a press on it, starts an edit: a character goes in at the caret, Left, Right, Home and End move it (Cmd or Ctrl with an arrow goes to an end), Shift with any of them selects, Cmd or Ctrl+A selects all, a character, Backspace or Delete replaces the selection or takes the character either side of the caret, Enter writes the text without closing the menu, and Escape puts the value back. A press on another row, or the menu closing, keeps what was typed. The row draws its value in the foreground color with its selection and caret while it is typed into, and the panel leaves room to type. There is no IME composition, and a press does not place the caret.
- c5e74cf: A HUD menu's text row takes input-method composition: while an edit runs, `attachHud` moves the canvas's DOM focus to a hidden `<input>` placed at the caret, draws the text being composed underlined in place of the selection, and enters it when the composition ends. The HUD keeps focus while the input holds it, and keys typed there reach the widget as the canvas's would; keys belonging to a composition reach neither. Text the platform enters without a key, as from a character picker, is entered too. Alt+Backspace and Alt+Delete now delete a word.
  
  Adds API: `Widget.textInput`, typed `HudTextInput`, through which any widget can ask for the same hidden input.
- bb10dc8: A HUD menu's text row now edits by the platform's keys: on macOS, Cmd+Backspace deletes to the start of the line
  and Cmd+Delete (Fn+Cmd+Delete) to its end, with Option working by the word as before. On Windows and Linux, Ctrl
  works by the word (Ctrl+Arrow, Ctrl+Backspace, Ctrl+Delete) where it used to jump to an end, and Ctrl+Alt (AltGr)
  types its character instead of being swallowed.
- a2ce048: A HUD redrawing a widget allocates less each frame. `attachHud` refills a widget's cached entry in place rather than replacing it, a kit widget's `deps` hands back one array until it changes, and a text widget builds its command at the corner it is drawn at and returns the same array while nothing changed.
- 6cb0cf6: `@weasel-js/headless` adds `imeKey(e)`, whether a keydown belongs to an input method mid-composition: `isComposing`, or `keyCode` 229, which Safari sends for the Enter that ends a composition, or a `Process` or `Dead` key. This adds API. The hud's hidden text input, text-dom's `useTextEdit` and ui's `ComboBox` now use it in place of their own checks; `ComboBox` no longer commits typed text on Safari's composition-ending Enter, and `useTextEdit` also leaves `Process` and `Dead` keys alone.
  
  A context menu's text row and `PageTabs`' rename field leave Enter and Escape to an input method. Before, confirming a Japanese or Chinese candidate with Enter committed the half-typed text.
- 5b7d0ac: Breaking: an immediate action's params carry the event's point as `world`, a `WorldPoint`, in place of `worldX`/`worldY`, and a click's press point as `press` in place of `pressX`/`pressY`. Read `params.world.x` where you read `params.worldX`, and pass `{ world: { x, y } }` where you passed `{ worldX: x, worldY: y }`: to `trigger`, as a menu's params, and to an invoker called directly. The new exported `ImmediateParams` type names every field the dispatcher puts in the bag; cast `params` to it to read them. `trigger` asks `enabled` at `params.world`. A parallax plane now carries `press` into the plane as it already did the release point. The align and flip actions' `'pointer'` reference reads `world` too. The input events themselves are unchanged: a `ClickEvent` still has `x`/`y` and `pressX`/`pressY`, and `useClipboardOps`' `paste(at)` keeps its `{ worldX, worldY }` shape.
- f645651: Text rewritten every frame stops allocating its layout and quad arrays. Adds API: `dropRuns(runs)` tells the text caches a runs array will not be laid out again, and `cachedLayoutRuns` and `cachedPaintRuns` take a last argument, `'keep'` (the default) or `'read'`, for a caller that is done with the result before its next call. A layout that no runs array files, that the structural list has let go, and that every caller only read gives its arrays to the next layout and painting of the same size. The renderer reads; a HUD text widget drops the runs it replaces. Results are unchanged.
- 7a6f462: `<CanvasView follows>` names a view whose layers this one paints and picks, read at every paint and pick, while it keeps its own rect and camera. Where that view owns a selection, this one acts on it and draws its chrome. A loupe that is a view follows whichever view is under its aim, so a lens over a `<CanvasView>` panel no longer shows or picks a layer the panel hides, and a press in it selects into the panel's own selection where the panel has one.
- Updated dependencies [d8fbd3d]
- Updated dependencies [b4cc0d7]
- Updated dependencies [575e470]
- Updated dependencies [79357fc]
- Updated dependencies [47656e3]
- Updated dependencies [ad58b32]
- Updated dependencies [f045da7]
- Updated dependencies [ac7aa31]
- Updated dependencies [e1bbdcd]
- Updated dependencies [a1b06d8]
- Updated dependencies [9725598]
- Updated dependencies [592b6e5]
- Updated dependencies [41a013b]
- Updated dependencies [965e698]
- Updated dependencies [fda48f1]
- Updated dependencies [070f3d0]
- Updated dependencies [f2188ba]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [8b14236]
- Updated dependencies [61e07e5]
- Updated dependencies [88573be]
- Updated dependencies [b142892]
- Updated dependencies [ec07e24]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [e7f4305]
- Updated dependencies [8ef803d]
- Updated dependencies [c01c5f0]
- Updated dependencies [23bb196]
- Updated dependencies [783756a]
- Updated dependencies [2692828]
- Updated dependencies [1c046e3]
- Updated dependencies [11e2b7d]
- Updated dependencies [3c3a219]
- Updated dependencies [767713e]
- Updated dependencies [b59380e]
- Updated dependencies [ba998f9]
- Updated dependencies [9a963cd]
- Updated dependencies [6a69c27]
- Updated dependencies [b0a55a6]
- Updated dependencies [6cb0cf6]
- Updated dependencies [5b7d0ac]
- Updated dependencies [930f2fa]
- Updated dependencies [edc7324]
- Updated dependencies [e7fca17]
- Updated dependencies [1d39cf6]
- Updated dependencies [e5ea7e8]
- Updated dependencies [22472a1]
- Updated dependencies [ec6d7d3]
- Updated dependencies [80789ff]
- Updated dependencies [f695cff]
- Updated dependencies [b1b16ce]
- Updated dependencies [b15704a]
- Updated dependencies [4aa138a]
- Updated dependencies [81d08f7]
- Updated dependencies [5e24531]
- Updated dependencies [a29d2df]
- Updated dependencies [4aa9b8b]
- Updated dependencies [39cb8ed]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [18c96c3]
- Updated dependencies [f30c624]
- Updated dependencies [b06e2b9]
- Updated dependencies [9ef7751]
- Updated dependencies [34a364e]
- Updated dependencies [d68c4f8]
- Updated dependencies [4c0141f]
- Updated dependencies [f9282f7]
- Updated dependencies [01b103e]
- Updated dependencies [230a206]
- Updated dependencies [2e4943e]
- Updated dependencies [19e4c11]
- Updated dependencies [a80f8be]
- Updated dependencies [6940f43]
- Updated dependencies [8e2c8c8]
- Updated dependencies [ebe1f55]
- Updated dependencies [78213f7]
- Updated dependencies [0fc0e50]
- Updated dependencies [3401898]
- Updated dependencies [058fcdf]
- Updated dependencies [dc6f83a]
- Updated dependencies [880f2b0]
- Updated dependencies [871a56b]
- Updated dependencies [f645651]
- Updated dependencies [7507e13]
- Updated dependencies [eb43052]
- Updated dependencies [348a400]
- Updated dependencies [1e54d33]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [ca31c35]
- Updated dependencies [d5c4ee6]
- Updated dependencies [775b724]
- Updated dependencies [69d6ede]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
- Updated dependencies [7a6f462]
- Updated dependencies [de97d4d]
- Updated dependencies [9abd787]
- Updated dependencies [461b6e1]
- Updated dependencies [09442dc]
- Updated dependencies [fceb8c5]
  - @weasel-js/core@1.14.0
  - @weasel-js/font@1.14.0
  - @weasel-js/paint@1.14.0
  - @weasel-js/gestures@1.14.0
  - @weasel-js/geom@1.14.0
  - @weasel-js/menu@1.14.0
  - @weasel-js/headless@1.14.0
  - @weasel-js/theme@1.14.0
  - @weasel-js/loupe@1.14.0
  - @weasel-js/icons@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- 16464c5: `cullDrawCommands` now culls a group with effects: it drops one whose children's bound, grown by
  how far its effects reach and cut by its clip, misses the cull rect, and keeps it whole otherwise. A
  group whose effects do not say how far they reach is still always kept. Effect reach is in device
  pixels, so `cullDrawCommands` takes the density as a new, required fourth argument, `dpr`.
  
  That density reaches a layer through a new `LayerDims` type, `Dims` plus `dpr`, which is what
  `RenderLayer.draw` and `deps`, `drawLayers`, `drawOneLayer`, `CanvasViewHandle.draw` and hud's
  `HudContentCtx.dims` now take. A layer written against `Dims` still type-checks; code that calls
  `draw` itself must pass `dpr`. `SceneViewCull` gains `dpr` too, which `sceneViewFrame` and
  `renderSceneToCanvas` fill from their `dpr` argument. These are breaking for direct callers.
- 6bb74c2: **Breaking.** Four props now decide how a component looks, and each is a hint the component draws from as it sees fit: `stance` (the angle it comes from), `grade` (how serious), `emphasis` (how loud), and `tint` (an exact color). They replace a prop that meant two things and four spellings of severity. Color resolves as tint, then grade, then stance; emphasis sets how loudly it shows. Stance and emphasis pass to everything inside a surface; grade and tint do not, so a `danger` dialog's Cancel button stays plain.
  
  | Was | Now |
  |---|---|
  | `status="accent"` / `"muted"` / `"neutral"` | `emphasis="high"` / `"low"` / nothing |
  | `status="success"`, `"warn"`, `"danger"`, `"info"` | `grade="…"` |
  | Badge `status="custom"` with `--badge-edge` | `tint={…}` |
  | `tone={…}` (palette index or color), KeyDiagram's per-key `tone` | `tint={…}` |
  | `stance="scope"` | `stance="clarify"` |
  | `stance="danger"` / `"notice"` / `"important"` | `grade="danger"` / `grade="warn"` / `emphasis="high"` |
  | Button `variant="primary"` / `"secondary"` | `stance="confirm"` / the default `variant="solid"` |
  | Toast `tone: 'warning' \| 'error'`, `toast.warning`, `toast.error` | `grade: 'warn' \| 'danger'`, `toast.warn`, `toast.danger` |
  | labkit Toolbar `variant="danger"` | `grade="danger"` |
  
  New stances are `confirm` and `cancel`. `useStance`, `StanceProps` and the `@weasel-js/ui/stance` subpath are gone; use `useAppearance`, `AppearanceProps` and `@weasel-js/ui/appearance`. `BadgeStatus`, `CodeStatus`, `ButtonStatus`, `DetailRowStatus` and `ToastTone` are deleted; `Grade`, `Emphasis` and `Stance` are exported in their place, and `DetailRow`, labkit `Readout` and Toast take `grade`. `BADGE_STATUS_ICONS` is now `GRADE_ICONS` and `EMPHASIS_ICONS`, exported from `@weasel-js/ui` and `@weasel-js/ui/appearance`, and the status glyphs are `gradeSuccess`, `emphasisHigh` and `emphasisLow`.
  
  In `@weasel-js/theme`: `GRADES`, `GRADE_TOKENS`, `EMPHASES`, `EMPHASIS_FG`, `EMPHASIS_SLOTS` and `GRADE_SLOTS` join `STANCES`. `TONE_REF` is `TINT_REF` (`{ ref: 'tint' }`), the theme's tone list is its tint list (`ThemeProvider tints`, `useTints`, a theme's `"tints"`), and hud's `tones` option is `tints`. Stance tokens are renamed: `--wzl-stance-scope-*` → `--wzl-stance-clarify-*`, `--wzl-stance-<s>-tone(-mix)` → `-tint(-mix)`, `--wzl-panel-tone-mix` → `--wzl-panel-tint-mix`, `--wzl-button-primary-*` → `--wzl-button-confirm-*`; the danger, notice and important stance tokens are removed. A new `--wzl-info` token colors the info grade, so info badges and toasts take it, where info toasts used the accent before. Badge's `warn` now uses `--wzl-warning` rather than its own amber.
  
  <!-- bump-approved: minor: maintainer — 1.13.0-rc release requested 2026-10-24 -->
- Updated dependencies [42d4c13]
- Updated dependencies [b1c691a]
- Updated dependencies [16464c5]
- Updated dependencies [9a76fb5]
- Updated dependencies [6bb74c2]
- Updated dependencies [7e5f9e3]
- Updated dependencies [38d5ad1]
- Updated dependencies [7edd3be]
- Updated dependencies [cbb16ca]
- Updated dependencies [5f28e9c]
- Updated dependencies [e70d2cd]
- Updated dependencies [ed89d42]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [d5a9a80]
- Updated dependencies [3519c96]
- Updated dependencies [c7516cd]
- Updated dependencies [773f9c8]
- Updated dependencies [39c72a4]
- Updated dependencies [1f2a0b3]
- Updated dependencies [8c39126]
- Updated dependencies [1322310]
- Updated dependencies [a0bc69f]
- Updated dependencies [769eef8]
- Updated dependencies [bbee4df]
- Updated dependencies [4c113da]
  - @weasel-js/theme@1.13.0
  - @weasel-js/core@1.13.0
  - @weasel-js/geom@1.13.0
  - @weasel-js/menu@1.13.0
  - @weasel-js/loupe@1.13.0
  - @weasel-js/gestures@1.13.0
  - @weasel-js/font@1.13.0
  - @weasel-js/icons@1.13.0
  - @weasel-js/paint@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- 6bb74c2: **Breaking.** Four props now decide how a component looks, and each is a hint the component draws from as it sees fit: `stance` (the angle it comes from), `grade` (how serious), `emphasis` (how loud), and `tint` (an exact color). They replace a prop that meant two things and four spellings of severity. Color resolves as tint, then grade, then stance; emphasis sets how loudly it shows. Stance and emphasis pass to everything inside a surface; grade and tint do not, so a `danger` dialog's Cancel button stays plain.
  
  | Was | Now |
  |---|---|
  | `status="accent"` / `"muted"` / `"neutral"` | `emphasis="high"` / `"low"` / nothing |
  | `status="success"`, `"warn"`, `"danger"`, `"info"` | `grade="…"` |
  | Badge `status="custom"` with `--badge-edge` | `tint={…}` |
  | `tone={…}` (palette index or color), KeyDiagram's per-key `tone` | `tint={…}` |
  | `stance="scope"` | `stance="clarify"` |
  | `stance="danger"` / `"notice"` / `"important"` | `grade="danger"` / `grade="warn"` / `emphasis="high"` |
  | Button `variant="primary"` / `"secondary"` | `stance="confirm"` / the default `variant="solid"` |
  | Toast `tone: 'warning' \| 'error'`, `toast.warning`, `toast.error` | `grade: 'warn' \| 'danger'`, `toast.warn`, `toast.danger` |
  | labkit Toolbar `variant="danger"` | `grade="danger"` |
  
  New stances are `confirm` and `cancel`. `useStance`, `StanceProps` and the `@weasel-js/ui/stance` subpath are gone; use `useAppearance`, `AppearanceProps` and `@weasel-js/ui/appearance`. `BadgeStatus`, `CodeStatus`, `ButtonStatus`, `DetailRowStatus` and `ToastTone` are deleted; `Grade`, `Emphasis` and `Stance` are exported in their place, and `DetailRow`, labkit `Readout` and Toast take `grade`. `BADGE_STATUS_ICONS` is now `GRADE_ICONS` and `EMPHASIS_ICONS`, exported from `@weasel-js/ui` and `@weasel-js/ui/appearance`, and the status glyphs are `gradeSuccess`, `emphasisHigh` and `emphasisLow`.
  
  In `@weasel-js/theme`: `GRADES`, `GRADE_TOKENS`, `EMPHASES`, `EMPHASIS_FG`, `EMPHASIS_SLOTS` and `GRADE_SLOTS` join `STANCES`. `TONE_REF` is `TINT_REF` (`{ ref: 'tint' }`), the theme's tone list is its tint list (`ThemeProvider tints`, `useTints`, a theme's `"tints"`), and hud's `tones` option is `tints`. Stance tokens are renamed: `--wzl-stance-scope-*` → `--wzl-stance-clarify-*`, `--wzl-stance-<s>-tone(-mix)` → `-tint(-mix)`, `--wzl-panel-tone-mix` → `--wzl-panel-tint-mix`, `--wzl-button-primary-*` → `--wzl-button-confirm-*`; the danger, notice and important stance tokens are removed. A new `--wzl-info` token colors the info grade, so info badges and toasts take it, where info toasts used the accent before. Badge's `warn` now uses `--wzl-warning` rather than its own amber.
  
  <!-- bump-approved: minor: maintainer — 1.13.0-rc release requested 2026-10-24 -->
- Updated dependencies [6bb74c2]
- Updated dependencies [7e5f9e3]
- Updated dependencies [38d5ad1]
- Updated dependencies [7edd3be]
- Updated dependencies [cbb16ca]
- Updated dependencies [5f28e9c]
- Updated dependencies [e70d2cd]
- Updated dependencies [ed89d42]
- Updated dependencies [04b862d]
- Updated dependencies [7e7549c]
- Updated dependencies [d5a9a80]
- Updated dependencies [3519c96]
- Updated dependencies [c7516cd]
- Updated dependencies [773f9c8]
- Updated dependencies [39c72a4]
- Updated dependencies [1f2a0b3]
- Updated dependencies [8c39126]
- Updated dependencies [1322310]
- Updated dependencies [a0bc69f]
- Updated dependencies [769eef8]
- Updated dependencies [bbee4df]
- Updated dependencies [4c113da]
  - @weasel-js/theme@1.13.0-rc.0
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/core@1.13.0-rc.0
  - @weasel-js/menu@1.13.0-rc.0
  - @weasel-js/loupe@1.13.0-rc.0
  - @weasel-js/gestures@1.13.0-rc.0
  - @weasel-js/font@1.13.0-rc.0
  - @weasel-js/icons@1.13.0-rc.0
  - @weasel-js/paint@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- c697535: Every binding the kit ships now declares an id, so a binding override names it by that id rather
  than by its owner and position: `undo.key`, `rect.drag`, `nudge.left.big`, `selection.rotate.handle`,
  `tool.activate.rect`. The scheme is `<owner>.<role>`, the owner being the action for an action's own
  binding and the tool or entry for a contribution's (`docs/taxonomy.md`, "binding override"). An
  override written against a positional id such as `select#3` no longer reaches its binding.
  
  An action's `defaultBinding` that was a bare spec is now a one-entry `{ spec, opts: { id } }` array;
  code reading `defaultBinding` as a spec reads it through `actionBindings`.
- Updated dependencies [dbd6711]
- Updated dependencies [0996ce6]
- Updated dependencies [3716e73]
- Updated dependencies [b571ad6]
- Updated dependencies [13e597d]
- Updated dependencies [400b393]
- Updated dependencies [40d87f7]
- Updated dependencies [1cc3d07]
- Updated dependencies [78f29de]
- Updated dependencies [92a0f2d]
- Updated dependencies [c697535]
- Updated dependencies [c2fb65c]
- Updated dependencies [2c52cc5]
- Updated dependencies [94ebd35]
- Updated dependencies [24f2495]
- Updated dependencies [d9fd036]
- Updated dependencies [f461572]
- Updated dependencies [3bf5edb]
- Updated dependencies [e9304f4]
- Updated dependencies [92b8df8]
- Updated dependencies [91a1d84]
- Updated dependencies [1a72259]
- Updated dependencies [eec50d7]
  - @weasel-js/geom@1.12.0
  - @weasel-js/menu@1.12.0
  - @weasel-js/core@1.12.0
  - @weasel-js/paint@1.12.0
  - @weasel-js/gestures@1.12.0
  - @weasel-js/theme@1.12.0
  - @weasel-js/loupe@1.12.0
  - @weasel-js/font@1.12.0
  - @weasel-js/icons@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- c2dfd4e: A menu can hold a line of text edited in place: `MenuTextEntry` (`kind: 'text'`), with the controller's `textValue` and `setText` holding what was typed while the menu stays open. A string leaf in a schema drawn as a menu becomes one when something writes it, and stays a read-only `Name: value` row when it is a `readout` or nothing does. The DOM menu draws a text field that Enter on the row focuses; Enter or blur writes the text and Escape puts it back. The HUD menu has no text entry, so it draws the row's value read-only.
- Updated dependencies [70b12d1]
- Updated dependencies [3b5750f]
- Updated dependencies [768be71]
- Updated dependencies [9390be4]
- Updated dependencies [1dd65f5]
- Updated dependencies [411b629]
- Updated dependencies [267d5e4]
- Updated dependencies [922cddf]
- Updated dependencies [d5a4102]
- Updated dependencies [9cd12f7]
- Updated dependencies [e5ba382]
- Updated dependencies [8e317f5]
- Updated dependencies [abf41a7]
- Updated dependencies [312eb35]
- Updated dependencies [7ffc196]
- Updated dependencies [25a112b]
- Updated dependencies [4d99526]
- Updated dependencies [853ce69]
- Updated dependencies [8c1861a]
- Updated dependencies [6440997]
- Updated dependencies [44cf2c5]
- Updated dependencies [8ff750f]
- Updated dependencies [161c9c4]
- Updated dependencies [33fa471]
- Updated dependencies [2eb0370]
- Updated dependencies [c726003]
- Updated dependencies [e30f4df]
- Updated dependencies [8c2a9a9]
- Updated dependencies [1156d63]
- Updated dependencies [13fc67f]
- Updated dependencies [adadf5e]
- Updated dependencies [b3aa7cb]
- Updated dependencies [50da815]
- Updated dependencies [995eac7]
- Updated dependencies [ee2f0fc]
- Updated dependencies [716561f]
- Updated dependencies [ee4cf85]
- Updated dependencies [d892435]
- Updated dependencies [1a1bb83]
- Updated dependencies [c497405]
- Updated dependencies [0e24110]
- Updated dependencies [c2dfd4e]
- Updated dependencies [0f455dc]
- Updated dependencies [4bf5dec]
- Updated dependencies [15efc86]
- Updated dependencies [fe2a8c5]
- Updated dependencies [23dbaff]
- Updated dependencies [b7e6edc]
- Updated dependencies [c29ac84]
- Updated dependencies [87cded1]
- Updated dependencies [07b686c]
- Updated dependencies [24267d3]
- Updated dependencies [041bc38]
- Updated dependencies [683dea0]
- Updated dependencies [61e7b0c]
- Updated dependencies [f819e61]
- Updated dependencies [5053f5b]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [ac892f8]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
- Updated dependencies [1bb4752]
- Updated dependencies [e9404d0]
- Updated dependencies [433540d]
  - @weasel-js/core@1.11.1
  - @weasel-js/gestures@1.11.1
  - @weasel-js/geom@1.11.1
  - @weasel-js/theme@1.11.1
  - @weasel-js/menu@1.11.1
  - @weasel-js/font@1.11.1
  - @weasel-js/icons@1.11.1
  - @weasel-js/loupe@1.11.1
  - @weasel-js/paint@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- c96f8a0: `attachMenuHost(hud, host, …)` draws the open context menu as a HUD widget, from the same model the DOM menu uses: keyboard, typeahead, submenus and on-canvas placement. It takes focus while open, swallows every key pressed while it has focus, and closes when a press lands anywhere else. It does not yet draw icons, shortcut chips or check marks, and screen readers get only its name.
  
  A widget can now set `focusRing: false` to keep the HUD from drawing its focus ring around it; the menu does, since its highlighted row already shows where focus is. Menu labels are measured from the advances of the font the HUD draws in, and `measureLabel` is exported for a `measure` override to build on.
- ac503c9: A widget can declare an `accessibleTree`: a tree of ARIA roles, states, and labels, with the node the keyboard is on marked `active`. While the widget holds focus, the hud mirrors it as visually hidden DOM beside the canvas, which owns the mirror through `aria-owns` and points at the active node through `aria-activedescendant`; a change of highlight alone moves that pointer and leaves the elements in place. The WebGL context menu declares one, so a screen reader sees its rows as `menuitem` and `menuitemcheckbox` elements with their checked and disabled states, an open submenu as a nested `menu`, and the highlighted row as it moves.
- 4a44657: The WebGL context menu reads its shadow as the DOM panel does, `var(--wzl-bevel-raised, 0 8px 24px var(--wzl-shadow))`, so a theme's bevel reaches it: outer layers draw beneath the panel, `inset` layers over its face inside the border. Inset layers draw hard-edged whatever their blur. `boxShadowCommands` in hud draws any `box-shadow` list around a rounded box.
  
  theme adds `expandVars`, which substitutes the `var()` references a resolved theme's values can still hold, fallbacks included, and `parseBoxShadow`, which reads a `box-shadow` value into its layers.
- 914ff3d: The WebGL context menu closes on a wheel outside its panels, when the window loses focus and on resize, as the DOM menu does. Closing it with Escape, a chosen item or any of those gives HUD focus back to the widget that held it when the menu opened, with its focus ring if it had one; a press that moves focus elsewhere keeps that focus.
- 58e558d: The WebGL context menu draws each row's icon in the icon column, at 16px and in the row's color, as the DOM row does; a checked row draws its check there instead. `attachMenuHost` and `createMenuWidget` take `icons`, an icon registry or anything with its `get` and `getVersion`, and a menu without one draws no icons.
  
  `glyphCommands` draws an icon glyph as draw commands, placed in a square and colored wherever it says `currentColor`. It reads the elements the icon tables use, their presentation attributes and transforms, and a nested `svg` as a clip; a `clip-path` pointing into `defs` does not clip.
- b14dec1: The WebGL context menu draws each row's shortcut at the row's end, in the muted color and formatted as the DOM menu formats it, and a check mark in the icon column for a row whose action is on, so a toggle's state shows. A panel widens to fit a label and its shortcut. Panels are rounded by `--wzl-radius-md` and cast the DOM panel's default shadow in `--wzl-shadow`. Icons are not drawn yet.
- 90851d1: A schema drawn as a menu keeps its number, color, and string leaves. `resolveSchemaMenu` turns a number leaf into a new `number` menu entry, in the units the leaf shows, and a color leaf into a new `color` entry; a string reads as a disabled `Name: value` row. Both are new `MenuEntry` kinds, so code that switches over every kind needs a case for each.
  
  A number row edits in place and the menu stays open. The DOM menu holds a field in the row: Enter on the highlighted row moves focus into it, the arrow keys step it there, and Enter or Escape hands focus back to the menu. The HUD menu draws a minus and a plus chip either side of the value. In both, `+` and `-` step the highlighted row. The menu controller's new `numberValue`, `setNumber`, and `spin` hold what was set while the menu is open, and `menuNumberText` prints a value as a renderer with no field does.
  
  A color row shows a swatch and the hex and is read-only in both menus.
  
  `clampToBounds`, `snapToStep`, and `spinKey` move from `@weasel-js/ui`'s internals to `@weasel-js/quantity`, where the menu model steps with them too.
- 797bf34: A number row in a menu drawn from a schema now honors the leaf's `endless` and `infinity`. An endless end sits one step past its bound, as it does on an endless slider, so stepping up from the bound reaches infinity, and an infinity stored there shows as the leaf's word for it, with no unit after it. This holds in the DOM menu and the HUD menu alike. The DOM menu's field also reads typed units now, in any unit the leaf's `unit` accepts.
  
  `clampToBounds` and `spinKey` in `@weasel-js/quantity` take an `endless` bound. `endlessAllows`, `endlessAt`, `endlessTrack`, and the `Endless` type have moved there from `@weasel-js/ui`, which still re-exports `Endless`. `UnitField` takes `endless` as well, so a property row's plain number field keeps an infinity typed at an endless end where it used to clamp it to the bound. `prefUnitAccepts` is now exported from `@weasel-js/prefs`, which ui and routing both use. `prefDisplayBounds` returns the leaf's `endless`, with its ends swapped under a unit that runs backward. `MenuNumberEntry` gains `endless`, `infinity`, and `accepts`. `menuNumberText` now takes the entry in place of a suffix and a display.
- 57725cc: Menus hang under a rect and register commands from callbacks. `placeMenuUnder` in `@weasel-js/menu` is new public API: it places a menu under a rect, flips it above, and right-aligns it at the right edge. `MenuOpenRequest.under` is an additive field, honored by the DOM and WebGL menu renderers, and `BarMenu` passes its button's rect. `BarMenu` takes an additive `defaultOpen` prop: it opens the menu once on mount, without taking focus, retrying as commands register until the menu has rows. `useCommand(id, label, run, options?)` is new public API in `@weasel-js/routing/react` and `@weasel-js/core`; its `icon` option takes an `IconRef`. The asset editor files menu roots under a "Menus" heading and previews them open.
- 2f51085: Menus take access letters and links. `access` on `PrefBase`, `PrefGroup` and `PrefSection` names a menu item's letter; the resolver carries it, and an alias's own letter wins over its target's. `@weasel-js/menu` gains `accessMatch` (finds the item a typed letter selects), `withLinks` (runs a link row's `href` through a navigator the host passes), and `href` and `current` on items. `onEdge` is new on the menu controller, called when Left or Right is pressed at a boundary. Link rows now navigate in the WebGL host. `KeyEffect` gained an `edge` variant, and `keyStep` now returns it for Left and Right at a boundary, which breaks a consumer that switches exhaustively over the effect: add a case for it.
- f34b290: A `<CanvasView>` can nest in another through `parent`: its `bounds` are measured from that view's
  rect, a thunked `bounds` or `view` receives that view's camera and size, it paints cut to that view
  and only the layers that view paints, and input inside it lands in its world before that view's.
  `SceneCanvasApi.viewAt` names the innermost view under a canvas point. An interactive or
  view-backed loupe now magnifies the camera of the view under its aim, so over a panel it shows and
  edits the panel's world. `createViewportLayer` and `ResolvableView` take an optional `clip`.
- Updated dependencies [304f53a]
- Updated dependencies [3ffe020]
- Updated dependencies [b882b2e]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [6f839dd]
- Updated dependencies [95d22f1]
- Updated dependencies [327fb63]
- Updated dependencies [5338358]
- Updated dependencies [7116c36]
- Updated dependencies [1c76897]
- Updated dependencies [4447e67]
- Updated dependencies [84dd318]
- Updated dependencies [e0608bf]
- Updated dependencies [b0f392c]
- Updated dependencies [cf7b009]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [1322a03]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [89271a6]
- Updated dependencies [72a0ea2]
- Updated dependencies [14b7551]
- Updated dependencies [eec8a5b]
- Updated dependencies [1774dc4]
- Updated dependencies [8ff3b4b]
- Updated dependencies [02cbe1d]
- Updated dependencies [d2749ce]
- Updated dependencies
- Updated dependencies [8374354]
- Updated dependencies [5b20cca]
- Updated dependencies [516914b]
- Updated dependencies [6525caa]
- Updated dependencies [f4dd2ff]
- Updated dependencies [5adbb76]
- Updated dependencies [0382007]
- Updated dependencies [4a44657]
- Updated dependencies [d0daf94]
- Updated dependencies [63b310c]
- Updated dependencies [b36ceac]
- Updated dependencies [34f8b09]
- Updated dependencies [ebb8804]
- Updated dependencies [c6a0a52]
- Updated dependencies [d86f89e]
- Updated dependencies [6812344]
- Updated dependencies [fb75358]
- Updated dependencies [ef6b6ae]
- Updated dependencies [e4642bb]
- Updated dependencies [90851d1]
- Updated dependencies [797bf34]
- Updated dependencies [fe20dc4]
- Updated dependencies [e901a2b]
- Updated dependencies [da45b33]
- Updated dependencies [57725cc]
- Updated dependencies [2f51085]
- Updated dependencies [3f89d6b]
- Updated dependencies [86725ed]
- Updated dependencies [f34b290]
- Updated dependencies [679138c]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a2dcbfb]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [8775065]
- Updated dependencies [d4d28ad]
- Updated dependencies [ad8f48a]
- Updated dependencies [5274f79]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [66e3696]
- Updated dependencies [5973184]
- Updated dependencies [7afe8cd]
- Updated dependencies [3378ade]
- Updated dependencies [71c079d]
- Updated dependencies [c0d59c6]
- Updated dependencies [f426089]
- Updated dependencies [dcca70c]
- Updated dependencies [420e4b2]
- Updated dependencies [bfb566c]
- Updated dependencies [d019f44]
- Updated dependencies [79b65f5]
- Updated dependencies [cc54285]
- Updated dependencies [e021579]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [cc11671]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [39f86d1]
- Updated dependencies [f3398d4]
- Updated dependencies [86a5ec7]
- Updated dependencies [c2048de]
- Updated dependencies [e562d4b]
- Updated dependencies [7947fdf]
- Updated dependencies [9073669]
- Updated dependencies [798e9b0]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [e287da2]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [3eb2abc]
- Updated dependencies [e554ae5]
- Updated dependencies [70fe7cc]
- Updated dependencies [c4e499e]
- Updated dependencies [ecdf4d0]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1efa251]
- Updated dependencies [1faab2d]
- Updated dependencies [15fbffb]
- Updated dependencies [d705830]
- Updated dependencies [398d71e]
- Updated dependencies [ebc9858]
- Updated dependencies [329aa39]
- Updated dependencies [06d23a3]
- Updated dependencies [d8160be]
  - @weasel-js/registry@1.11.0
  - @weasel-js/core@1.11.0
  - @weasel-js/geom@1.11.0
  - @weasel-js/gestures@1.11.0
  - @weasel-js/theme@1.11.0
  - @weasel-js/icons@1.11.0
  - @weasel-js/menu@1.11.0
  - @weasel-js/paint@1.11.0
  - @weasel-js/font@1.11.0
  - @weasel-js/loupe@1.11.0

## 1.10.1

### Patch Changes

- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- Updated dependencies [113c088]
- Updated dependencies [cbd5b4d]
- Updated dependencies [d3b73b9]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [faf8ff3]
- Updated dependencies [8bee821]
- Updated dependencies [88b8840]
- Updated dependencies [67a7de8]
- Updated dependencies [f6e3e90]
- Updated dependencies [74ba77e]
- Updated dependencies [a8e8048]
- Updated dependencies [755b7ff]
- Updated dependencies [1d3ca5c]
- Updated dependencies [566f15e]
- Updated dependencies [ee59ccd]
- Updated dependencies [f22f5ce]
- Updated dependencies [92e6291]
- Updated dependencies [2216d1b]
- Updated dependencies [a7144f4]
- Updated dependencies [35c4879]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [f8faa63]
- Updated dependencies [3bc85c9]
- Updated dependencies [d8b51a4]
- Updated dependencies [d0c3896]
- Updated dependencies [3448831]
- Updated dependencies [27fe0fb]
- Updated dependencies [8bbf878]
- Updated dependencies [b5267f9]
- Updated dependencies [62e766c]
- Updated dependencies [5485d35]
- Updated dependencies [690ea72]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
- Updated dependencies [bad37cf]
- Updated dependencies [9e84e5d]
- Updated dependencies [c56fc4a]
- Updated dependencies [ef29364]
- Updated dependencies [2f48645]
- Updated dependencies [92c2e8e]
- Updated dependencies [711ae46]
- Updated dependencies [365eae0]
- Updated dependencies [781a15e]
- Updated dependencies [a092978]
  - @weasel-js/core@1.10.1
  - @weasel-js/geom@1.10.1
  - @weasel-js/theme@1.10.1
  - @weasel-js/font@1.10.1
  - @weasel-js/paint@1.10.1
  - @weasel-js/registry@1.10.1
  - @weasel-js/loupe@1.10.1

## 1.10.0

### Patch Changes

- 18547a3: Adds API: `cssColorLiteral(css)` in `@weasel-js/paint` reads any color string `parseColor` reads as an `srgb` `ColorLiteral`, and throws as it does on one it cannot. `colorLiteralToCss(literal)` writes a literal as a CSS color: hex where `colorLiteralToHex` has one, else `color(<space> …)`.
  
  Adds API: `@weasel-js/theme` resolves a paint `ColorSource` under a theme. `colorSourceCss(source, ctx?)` writes one as a CSS color and `colorSourceLiteral(source, ctx?)` resolves one to a literal for a surface with no cascade; `useColorCss()` in `@weasel-js/theme/react` is the first against the provider in force. A `ColorRef` names, in order: an entry of the palette on the context; `tone` (`TONE_REF`) with an index into the tone list, wrapping; a theme token by its name without the `--wzl-` prefix (`{ ref: 'accent' }`); a ramp by name with the index of a step (`{ ref: 'swatch', index: 3 }`); or a custom property spelled out (`{ ref: '--my-color' }`), which need not be the theme's. A ref the theme answers is written to CSS as its custom property, so it follows a mode change without a re-render; a palette entry or a function is written as the literal it resolves to in the provider's selection.
  
  Adds API: `<ThemeProvider palette>` takes a paint `Palette` whose names a `ColorRef` in that subtree resolves before the theme's own, and `ThemeContextValue` carries it as `palette`. These rules for what a ref names were chosen on an agent's judgment.
  
  Breaking: a `tone` is `number | ColorSource`, no longer `number | string`. That is `StanceProps.tone` in `@weasel-js/ui`, so every stanced surface (`Badge`, `Button`, `Callout`, `Code`, `Dialog`, `LayerList` items, `MotifFrame`, `Powerline` segments, `PropertyGroup`, `PropertyPanel`, `Subpanel`), labkit's `ControlPanel`, `ControlMatrix`, and sidebar sections, and forge's `Library.tone`. An index is unchanged. A CSS string no longer typechecks: write a color as `cssColorLiteral('#2b6cb0')`, a theme token as `{ ref: 'accent' }`, and anything only CSS can say as a custom property of your own, `{ ref: '--my-tone' }`. A tone nothing answers now draws as no tone. `@weasel-js/ui` now depends on `@weasel-js/paint`.
  
  Breaking: the other colors `@weasel-js/ui` takes are `ColorSource` too, each written through `useColorCss`: `Plot2D`'s `grid.color` and `axes.color`, `CurveField`'s mark `color`, the `color` of a curve `fill` (`FillSettings`, on `CurveEditor` and `createFunctionLayer`), and the Badge effects' `outline.color`, `sunbeams.color`, `metal.accent`, and `aqua.accent`. Each one's default draws as before.
  
  Breaking: `@weasel-js/hud` names colors the same way. A window's `tone` (`WindowOptions.tone`, `setTone`) is `number | ColorSource`, and the draw contexts (`HudDrawCtx`, `HudContentCtx`) carry `color(source)`, a source resolved to a hex, in place of `toneAt(i)`; a widget that called `ctx.toneAt(2)` calls `ctx.color({ ref: 'tone', index: 2 })`. `AttachHudOptions.tones` is a `ColorSourceContext`, so its tone list is optional and it may carry a palette.
- 3bda2ef: A subscriber that throws no longer stops the subscribers after it, or throws into whatever caused the notify, in a canvas source's `subscribeFrame` and a HUD's `subscribeFocus` and `subscribeFrame`. Each now notifies through `createEmitter`, so the error goes to `console.error` as `weasel: a subscriber threw`. Both packages now depend on `@weasel-js/registry`.
- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- 3a92afc: Breaking: the paint model's serialized shape changed in three ways, and its type names in two. Nothing reads the old shapes.
  
  **A fill is a record holding a paint, as a stroke is.** Every `fill` slot now takes a `Fill`, `{ paint?: Paint }`, where it took a bare paint: node data, draw commands (`CommandFill`), text styles and runs, and the affordance and overlay paint options. `fill: { color: '#abc' }` becomes `fill: { paint: { color: '#abc' } }`, beside `stroke: { paint: { color: '#000' }, width: 2 }`. `fill: null` still means no fill, and a fill with no `paint` paints nothing. `commandFill(fill, box)` resolves a node's fill for a draw command the way `commandStroke` resolves its stroke; resolving a bare paint is `commandPaint`.
  
  **A paint names its variant under `kind`, not `fill`.** `{ fill: 'linear-gradient', … }` becomes `{ kind: 'linear-gradient', … }`, the word the paint-kind registry already used. A solid still omits it. `asPaint` takes `{ kind: string }`.
  
  **Each built-in tile is its own paint kind.** `{ fill: 'pattern', pattern: { tile: 'hatch', color, lineWidth }, units }` becomes `{ kind: 'hatch', color, lineWidth, units }`, and likewise `crosshatch`, `dots`, and `chunks`. A tile a consumer rasterized itself is `{ kind: 'texture', texture: handle }`. `TilePatternSpec` is now a union keyed on `kind`, so a tile's own fields are checked instead of being optional on every tile. An SVG exported before this change carries its tiles in the old shape and loses them on import, with a warning.
  
  Follows from the fill record: `DEFAULT_SHAPE_FILL` is a `Fill`, `createPathLayer`'s `getFill` returns a `CommandFill`, `setFill` and `setFillOpacity` write the record, and the default node properties describe `data.fill` as an object with one `paint` field, as `data.stroke` is. A node whose `fill` is a string or a bare paint now paints no fill. `SelectionPanel` built from those default properties no longer offers "None" for a fill, since it offers none for a paint nested in a record; clearing one goes through the `setFill` action.
  
  A tile paint has a `color`, so `'color' in paint` no longer means solid. `isSolidPaint(paint)` answers that.
  
  Renames: `FillStyle` is `Paint`, and `GradientUnits` is `PaintUnits`. The paint types named as fills are named as paints: `GradientPaint`, `MeshGradientPaint`, `CommandPaint`, `PosedPaint`, and `SolidPaint`, with `isGradientPaint` and `isMeshGradientPaint`. `isPatternSpec` is gone; `isTilePaint` and `isPatternPaint` replace it.
  
  Adds API: `Fill`, `CommandFill`, `commandFill`, `PatternPaint`, `TilePaint`, `TexturePaint`, `TileKind`, `PatternPlacement`, `TILE_KINDS`, `isTileKind`, `isTilePaint`, `isPatternPaint`, `isSolidPaint`, `tileSpecOf`, `patternPlacementOf`, and `seedTile`. A paint kind can name a `family` (`PaintKindFamily`); kinds sharing one are a single segment in `PaintInput`'s kind bar, and the built-in tiles and `texture` share `patternFamily`.
- 70bd9b9: Adds API: the rect and image widgets take a `claims` option and a `setClaims(claims)` setter, so one that is decoration in one mode can consume presses in another without being swapped out. The default is still `[]`. A rect that claims `pointer` is a scrim: a press on it no longer reaches the widgets or the scene beneath.
  
  `Widget.claims` was already read at every hit-test, so a hand-written widget can declare it as a getter; its doc now says so and a test holds it.
- f55435d: Fixes: a pixel-mode loupe whose aim held still kept showing the old picture, and `loupe.color` the old color, after an undo or a nudge changed what was under it. The lens now reads the framebuffer and the color again on the frame that lands after the content version or the camera moves. Its own redraw moves neither, so the new picture does not ask for another.
  
  Adds API: `createLoupe` takes `contentVersion`, the version of what the canvas paints; pass `CanvasExtensionApi.getPaintedVersion`. A lens given `views` reads it from there with no option. `LoupeHandle.refresh()` asks for a paint and re-reads on the frame that lands, for a change no version reports, such as a drag preview that has not committed. Without a version and without `refresh()`, an edit under a parked aim still shows only in vector mode.
- 54b013c: Removes what was left of tools running their own gestures. A tool declares bindings to actions, and nothing called these any more.
  
  Breaking, for code that used them:
  
  - `ToolCtx` is gone from `@weasel-js/routing` and `@weasel-js/core`. An action reads its `InvocationCtx`.
  - A function passed as `Tool.cursor` or `ToolDef.cursor` takes no argument: the type is `CursorSpec | (() => CursorSpec)`. A cursor that depends on the tool's state closes over that state. Before, the function was handed a context whose pointer position was always `0, 0` and whose modifiers were always up.
  - `Tool.previewPose`, `Tool.previewBounds`, and `Tool.previewIds` are gone, and a canvas no longer asks its tools for a preview. An in-flight preview comes from the action's `OngoingHandle` (`previewIds`, `previewPose`, `previewData`), which is where the kit's actions publish theirs. `CanvasHelpers.getPreviewSources()` returns those handles alone.
  - `Tool.initScratch` and `ToolDef.initScratch` are gone, and so is `ToolLifecycleCtx`. `onActivate` and `onDeactivate` take no argument; before, they were handed `{ scratch }`, the value `initScratch()` returned. A tool that keeps state between gestures holds it itself and closes over it, as the pen does.
  - `Tool`, `ToolDef`, and `defineTool` lose their scratch type parameter. In `@weasel-js/core` none of them takes a type argument: `Tool<null>` becomes `Tool`, and `defineTool<null>({ … })` becomes `defineTool({ … })`. In `@weasel-js/routing` the one parameter left is the overlay type: `Tool<TOverlay>`, `ToolDef<TOverlay>`, `defineTool<TOverlay>`.
  - `AnyToolOf<TOverlay>` is gone from `@weasel-js/routing`; `Tool<TOverlay>` is the same type.
  - `ToolPresentation` takes no type parameter, and a function passed as `presentation.icon` takes no argument. The palette only ever called it with `undefined`.
  
  Adds API: `CanvasExtensionApi.clientToWorld(clientX, clientY)` converts a client point to the canvas's world the way the canvas itself does, through the `clientToWorld` prop when one was given. Fixes a `<Canvas>` given that prop disagreeing with itself: hover used the override, and the test for whether a registered layer covers a point inside a `<CanvasView>` did not.
- Updated dependencies [dfc0dda]
- Updated dependencies [7d16908]
- Updated dependencies [cd8cbbd]
- Updated dependencies [1f7548d]
- Updated dependencies [a86d79f]
- Updated dependencies [ad15c29]
- Updated dependencies [90eae1c]
- Updated dependencies [96a63de]
- Updated dependencies [7140b5a]
- Updated dependencies [8e00180]
- Updated dependencies [fc267f3]
- Updated dependencies [4244046]
- Updated dependencies [88e3c8e]
- Updated dependencies [9f5cdb2]
- Updated dependencies [b9fb732]
- Updated dependencies [67f4d79]
- Updated dependencies [d137eaf]
- Updated dependencies [1837952]
- Updated dependencies [99553f7]
- Updated dependencies [5149cce]
- Updated dependencies [2c6246d]
- Updated dependencies [de60e10]
- Updated dependencies [2892438]
- Updated dependencies [b310df0]
- Updated dependencies [2a5d8ef]
- Updated dependencies [3994be7]
- Updated dependencies [e80de55]
- Updated dependencies [b3ba3d9]
- Updated dependencies [126116b]
- Updated dependencies [9296fb4]
- Updated dependencies [0e46e02]
- Updated dependencies [dee0a3b]
- Updated dependencies [b1f7521]
- Updated dependencies [e77f185]
- Updated dependencies [d675fed]
- Updated dependencies [497ddce]
- Updated dependencies [18547a3]
- Updated dependencies [d635e84]
- Updated dependencies [dc1f09c]
- Updated dependencies [fb3aa02]
- Updated dependencies [2ed751e]
- Updated dependencies [b3f1e4a]
- Updated dependencies [329f658]
- Updated dependencies [0449330]
- Updated dependencies [4878967]
- Updated dependencies [b3d45d9]
- Updated dependencies [2a141ac]
- Updated dependencies [7063584]
- Updated dependencies [06003a5]
- Updated dependencies [3bda2ef]
- Updated dependencies [da0335e]
- Updated dependencies [fb715f4]
- Updated dependencies [3777548]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [87dd1ad]
- Updated dependencies [3bacb3e]
- Updated dependencies [6b03b7e]
- Updated dependencies [b260415]
- Updated dependencies [c6bf78b]
- Updated dependencies [66d5455]
- Updated dependencies [a03f0ce]
- Updated dependencies [eb7f534]
- Updated dependencies [7548e82]
- Updated dependencies [eb3114f]
- Updated dependencies [0a37db1]
- Updated dependencies [a275f78]
- Updated dependencies [605ace8]
- Updated dependencies [0db7e81]
- Updated dependencies [6bb8035]
- Updated dependencies [5d82ef9]
- Updated dependencies [bc15034]
- Updated dependencies [1ce19c9]
- Updated dependencies [7d94bbb]
- Updated dependencies [1c9bc4e]
- Updated dependencies [525800f]
- Updated dependencies [dcf0554]
- Updated dependencies [5c7d50f]
- Updated dependencies [bb3e633]
- Updated dependencies [be611ae]
- Updated dependencies [ca09ae2]
- Updated dependencies [33c90ed]
- Updated dependencies [8d0498c]
- Updated dependencies [b3d4383]
- Updated dependencies [a6dff38]
- Updated dependencies [27c1c86]
- Updated dependencies [54b013c]
- Updated dependencies [a8ef308]
- Updated dependencies [5996856]
- Updated dependencies [0d1c052]
- Updated dependencies [71512af]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [bb53d86]
- Updated dependencies [18920a4]
- Updated dependencies [9b8bd89]
- Updated dependencies [efc1205]
- Updated dependencies [b4227bc]
- Updated dependencies [6139898]
- Updated dependencies [335f192]
- Updated dependencies [f3b977a]
- Updated dependencies [df159bc]
- Updated dependencies [7b9de2d]
- Updated dependencies [485bb80]
- Updated dependencies [21b6db7]
- Updated dependencies [970f489]
- Updated dependencies [5ef28a0]
- Updated dependencies [af48ee3]
- Updated dependencies [1c8c3fc]
- Updated dependencies [4d4d81c]
- Updated dependencies [ea54a64]
- Updated dependencies [8524e05]
- Updated dependencies [8ac6236]
- Updated dependencies [eafd001]
- Updated dependencies [1956417]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [74f364f]
- Updated dependencies [01d6e4e]
- Updated dependencies [32b3cc9]
- Updated dependencies [70413dd]
- Updated dependencies [fcf44fa]
- Updated dependencies [a91e5cd]
- Updated dependencies [91a479a]
- Updated dependencies [7afbc13]
- Updated dependencies [8f38287]
- Updated dependencies [936679d]
- Updated dependencies [813aea2]
- Updated dependencies [42f24c8]
- Updated dependencies [499af9b]
- Updated dependencies [8cc746f]
- Updated dependencies [a21947b]
- Updated dependencies [de07db0]
- Updated dependencies [4d3ff3f]
- Updated dependencies [85cb886]
- Updated dependencies [aed6320]
- Updated dependencies [9d11828]
- Updated dependencies [37463b5]
- Updated dependencies [3558fbb]
- Updated dependencies [bffba0a]
- Updated dependencies [5b97be1]
- Updated dependencies [efc5cea]
- Updated dependencies [32e243f]
- Updated dependencies [233f856]
- Updated dependencies [c9b9598]
- Updated dependencies [2705878]
- Updated dependencies [f59e769]
- Updated dependencies [bbb538e]
- Updated dependencies [e69e97f]
- Updated dependencies [9c19d5e]
- Updated dependencies [0e1f269]
- Updated dependencies [5b1a788]
- Updated dependencies [d3b9057]
- Updated dependencies [4fe6756]
- Updated dependencies [9fa373d]
- Updated dependencies [b76089a]
- Updated dependencies [54242f0]
- Updated dependencies [ad10f82]
- Updated dependencies [4042637]
- Updated dependencies [c9aaa07]
- Updated dependencies [0719af9]
- Updated dependencies [6073365]
- Updated dependencies [46fcc7e]
- Updated dependencies [90f8ec4]
- Updated dependencies [a297730]
- Updated dependencies [38fd203]
- Updated dependencies [9ad34e0]
- Updated dependencies [1d34f51]
- Updated dependencies [80b29f6]
- Updated dependencies [6941e0c]
- Updated dependencies [98ec291]
- Updated dependencies [ef3d83c]
- Updated dependencies [0d1c052]
  - @weasel-js/core@1.10.0
  - @weasel-js/theme@1.10.0
  - @weasel-js/geom@1.10.0
  - @weasel-js/font@1.10.0
  - @weasel-js/paint@1.10.0
  - @weasel-js/loupe@1.10.0
  - @weasel-js/registry@1.10.0

## 1.9.4

### Patch Changes

- 8a98a12: `useHud(ref, { font: { metricsUrl, atlasUrl } })` with the font object written inline detached and re-attached the HUD on every render of the component: the frame cache was dropped and a hovered widget got a `hoverleave` with the pointer still on it. `useHudContribution` handed `<SceneCanvas ambient>` a new entry each render for the same reason. Both now compare the font by its URLs.
- 1ccaf86: The hud loupe reported `#000000` as the color under the aim over a transparent pixel, where `@weasel-js/loupe`'s canvas source reports no color. `loupe.color`, `onColorChange`, and `pick` now answer `null` there.
- fc4676d: `@weasel-js/core/renderer` exports `releaseImageSource(source)`, which frees the texture every live renderer holds for an image source at once. Call it when replacing a bitmap that will not be drawn again, such as a video frame or a canvas snapshot; drawing the source later uploads it again. The pixel loupe now calls it on each refresh and on dispose, where it used to leave each replaced bitmap's texture for the garbage collector.
- 4d559ca: `isPlainObject` lives in `@weasel-js/registry` (core still exports it), and `@weasel-js/geom` exports a scalar `clamp(v, lo, hi)`. theme, prefs, labkit, and forge read plain objects through the one realm-safe test, so a `Date` or a `Map` no longer passes where they accept a record; ui's Slider and ResizeHandle, hud's loupe, and labkit's ZoomControl use geom's clamp. When its bounds cross, ResizeHandle now holds to `min` where it held to `max`. theme and prefs gain a dependency on registry, and ui's on geom moves from dev to runtime.
- 8d56051: A `kindOf` target predicate must now declare whether it reads the affordance hit: `TargetPredicate.readsAffordance` is required, and the exclusive-claim filter reads it and no longer guesses. Build one with the new `hitPredicate((hit, bodyTarget) => …)` or `bodyPredicate((bodyTarget) => …)`, exported from `@weasel-js/gestures` and `@weasel-js/core`. This is a breaking change: a bare function as `kindOf` is a type error, and one passed from untyped code counts as not reading the hit, so an exclusive claim bars its binding.
- Updated dependencies [6e2447b]
- Updated dependencies [9dfd8a5]
- Updated dependencies [4c4aa40]
- Updated dependencies [f17d213]
- Updated dependencies [7420a37]
- Updated dependencies [7b1da16]
- Updated dependencies [41a4b4e]
- Updated dependencies [50b294e]
- Updated dependencies [f7872a9]
- Updated dependencies [9d54d0a]
- Updated dependencies [d99eb26]
- Updated dependencies [0a2eba9]
- Updated dependencies [3df6f75]
- Updated dependencies [719b2eb]
- Updated dependencies [095c055]
- Updated dependencies [4b0688a]
- Updated dependencies [103f988]
- Updated dependencies [c567961]
- Updated dependencies [6ba9cad]
- Updated dependencies [3f18dbe]
- Updated dependencies [8d25bd4]
- Updated dependencies [bb078c0]
- Updated dependencies [663248a]
- Updated dependencies [c2a2a5d]
- Updated dependencies [92c8af4]
- Updated dependencies [9b4fc5c]
- Updated dependencies [e023a51]
- Updated dependencies [184be75]
- Updated dependencies [9ad839d]
- Updated dependencies [fb505bb]
- Updated dependencies [0aaeebc]
- Updated dependencies [e589003]
- Updated dependencies [ec79c3f]
- Updated dependencies [1c401e3]
- Updated dependencies [158e471]
- Updated dependencies [001aaae]
- Updated dependencies [a843f5a]
- Updated dependencies [2fda51b]
- Updated dependencies [a07e769]
- Updated dependencies [557c01d]
- Updated dependencies [b370885]
- Updated dependencies [8a21a87]
- Updated dependencies [86fd792]
- Updated dependencies [8f23c57]
- Updated dependencies [a7c9133]
- Updated dependencies [c289df7]
- Updated dependencies [eb123ad]
- Updated dependencies [f06caab]
- Updated dependencies [2b3b637]
- Updated dependencies [55fd8a6]
- Updated dependencies [fc8068c]
- Updated dependencies [efcb538]
- Updated dependencies [1268f79]
- Updated dependencies [452fffc]
- Updated dependencies [01f9a06]
- Updated dependencies [41bddcc]
- Updated dependencies [94abaef]
- Updated dependencies [20c2d26]
- Updated dependencies [f5d50b0]
- Updated dependencies [b39b0f3]
- Updated dependencies [eefcc9a]
- Updated dependencies [f66ec41]
- Updated dependencies [1896646]
- Updated dependencies [ccf595e]
- Updated dependencies [546fd8a]
- Updated dependencies [310c9db]
- Updated dependencies [ad0b554]
- Updated dependencies [7da269f]
- Updated dependencies [f21325d]
- Updated dependencies [bb5c5dc]
- Updated dependencies [04caa20]
- Updated dependencies [f12ac6a]
- Updated dependencies [8fca412]
- Updated dependencies [a2e0462]
- Updated dependencies [a8d8efb]
- Updated dependencies [234f718]
- Updated dependencies [5e1cbe4]
- Updated dependencies [8fa3cbc]
- Updated dependencies [fb297fb]
- Updated dependencies [657872c]
- Updated dependencies [110142d]
- Updated dependencies [39b26f9]
- Updated dependencies [3a4fa8e]
- Updated dependencies [71f5742]
- Updated dependencies [e39b73c]
- Updated dependencies [cf3d535]
- Updated dependencies [7c2e054]
- Updated dependencies [243984f]
- Updated dependencies [c527f50]
- Updated dependencies [b8a988c]
- Updated dependencies [9e51015]
- Updated dependencies [ab164dd]
- Updated dependencies [68dcc32]
- Updated dependencies [20617cc]
- Updated dependencies [71f5742]
- Updated dependencies [07d7cfe]
- Updated dependencies [2010b82]
- Updated dependencies [d490ebc]
- Updated dependencies [fc4676d]
- Updated dependencies [9d9eb3b]
- Updated dependencies [cc57bc6]
- Updated dependencies [420ba9c]
- Updated dependencies [abe11f9]
- Updated dependencies [316ecd0]
- Updated dependencies [fae67cb]
- Updated dependencies [b4f06f1]
- Updated dependencies [427ea6c]
- Updated dependencies [dcc041e]
- Updated dependencies [0a17152]
- Updated dependencies [f356bd0]
- Updated dependencies [9472e9a]
- Updated dependencies [928cafc]
- Updated dependencies [95e64cd]
- Updated dependencies [d01459d]
- Updated dependencies [1eee4df]
- Updated dependencies [cca79cf]
- Updated dependencies [5cd52f3]
- Updated dependencies [cad8bd9]
- Updated dependencies [190622a]
- Updated dependencies [36c6ca0]
- Updated dependencies [747e03e]
- Updated dependencies [6983df3]
- Updated dependencies [399033f]
- Updated dependencies [2d1c6af]
- Updated dependencies [e31a360]
- Updated dependencies [33e0710]
- Updated dependencies [a8e964e]
- Updated dependencies [b444e46]
- Updated dependencies [e4d444f]
- Updated dependencies [bdf0a97]
- Updated dependencies [0641010]
- Updated dependencies [667ca34]
- Updated dependencies [e06409e]
- Updated dependencies [1268f79]
- Updated dependencies [4d559ca]
- Updated dependencies [60ac0a5]
- Updated dependencies [93780f6]
- Updated dependencies [188604d]
- Updated dependencies [036d768]
- Updated dependencies [9f70b3c]
- Updated dependencies [812118e]
- Updated dependencies [4bbffa2]
- Updated dependencies [e640378]
- Updated dependencies [ec5e31d]
- Updated dependencies [2db1963]
- Updated dependencies [20cb4c6]
- Updated dependencies [0a83dfb]
- Updated dependencies [b413e19]
- Updated dependencies [d8b791e]
- Updated dependencies [dc856b3]
- Updated dependencies [0b93821]
- Updated dependencies [8b405d0]
- Updated dependencies [6fd724f]
- Updated dependencies [a145539]
- Updated dependencies [279d88f]
- Updated dependencies [60edb93]
- Updated dependencies [66f7465]
- Updated dependencies [9c10943]
- Updated dependencies [e98e95b]
- Updated dependencies [8261c9c]
- Updated dependencies [4787e75]
- Updated dependencies [c2ec0c3]
- Updated dependencies [16559ef]
- Updated dependencies [ba7cc48]
- Updated dependencies [569a013]
- Updated dependencies [ac8491b]
- Updated dependencies [5601761]
- Updated dependencies [7123087]
- Updated dependencies [1ca2395]
- Updated dependencies [47d868f]
- Updated dependencies [77fe781]
- Updated dependencies [d18b041]
- Updated dependencies [97bcbef]
- Updated dependencies [a53f3da]
- Updated dependencies [cd5ff3e]
- Updated dependencies [ec3c147]
- Updated dependencies [24bdb50]
- Updated dependencies [5d1ffd6]
- Updated dependencies [6b42996]
- Updated dependencies [6122f67]
- Updated dependencies [50cb70e]
- Updated dependencies [e9a28a0]
- Updated dependencies [ea6842f]
- Updated dependencies [54faddb]
- Updated dependencies [0cf2bf4]
- Updated dependencies [c5389a8]
- Updated dependencies [a1ea9ff]
- Updated dependencies [8953d33]
- Updated dependencies [8d56051]
- Updated dependencies [d16306d]
- Updated dependencies [b931128]
- Updated dependencies [a200c36]
- Updated dependencies [2bbcc5a]
- Updated dependencies [d3635ee]
- Updated dependencies [2098025]
- Updated dependencies [6a4a8ad]
- Updated dependencies [5b8578a]
- Updated dependencies [d8e003d]
- Updated dependencies [b3b209e]
- Updated dependencies [72002f8]
- Updated dependencies [26c11b8]
- Updated dependencies [e30e47c]
- Updated dependencies [12a42f0]
- Updated dependencies [732f5c3]
- Updated dependencies [44e1258]
- Updated dependencies [40533db]
- Updated dependencies [d71fc46]
- Updated dependencies [4334f6d]
- Updated dependencies [bb28e63]
- Updated dependencies [3dff419]
- Updated dependencies [8411fa2]
- Updated dependencies [611573e]
- Updated dependencies [ba4684e]
- Updated dependencies [0d82f92]
- Updated dependencies [6befeae]
- Updated dependencies [7c45605]
  - @weasel-js/core@1.9.4
  - @weasel-js/theme@1.9.4
  - @weasel-js/font@1.9.4
  - @weasel-js/paint@1.9.4
  - @weasel-js/geom@1.9.4
  - @weasel-js/loupe@1.9.4

## 1.9.3

### Patch Changes

- Updated dependencies [6a1afa1]
- Updated dependencies [c28a3cb]
- Updated dependencies [7cb27b7]
- Updated dependencies [e05c820]
  - @weasel-js/font@1.9.3
  - @weasel-js/core@1.9.3
  - @weasel-js/theme@1.9.3
  - @weasel-js/loupe@1.9.3
  - @weasel-js/geom@1.9.3
  - @weasel-js/paint@1.9.3

## 1.9.2

### Patch Changes

- Updated dependencies [3ba97df]
- Updated dependencies [1b7af8d]
- Updated dependencies [6e302e9]
  - @weasel-js/core@1.9.2
  - @weasel-js/theme@1.9.2
  - @weasel-js/loupe@1.9.2
  - @weasel-js/font@1.9.2
  - @weasel-js/geom@1.9.2
  - @weasel-js/paint@1.9.2

## 1.9.1

### Patch Changes

- Updated dependencies [c63f934]
  - @weasel-js/core@1.9.1
  - @weasel-js/loupe@1.9.1
  - @weasel-js/font@1.9.1
  - @weasel-js/geom@1.9.1
  - @weasel-js/paint@1.9.1
  - @weasel-js/theme@1.9.1

## 1.9.0

### Patch Changes

- c06cc26: Read action deps at their declared `DepSchema` types instead of casting them.
- Updated dependencies [c06cc26]
- Updated dependencies [dc5bcfc]
- Updated dependencies [0b8d6f8]
- Updated dependencies [0004749]
- Updated dependencies [1b22863]
- Updated dependencies [ad0da6c]
- Updated dependencies [2b03077]
- Updated dependencies [718769e]
- Updated dependencies [718769e]
- Updated dependencies [3088756]
- Updated dependencies [63d0bf8]
- Updated dependencies [4146713]
- Updated dependencies [24b2eaf]
- Updated dependencies [3088756]
  - @weasel-js/core@1.9.0
  - @weasel-js/paint@1.9.0
  - @weasel-js/loupe@1.9.0
  - @weasel-js/theme@1.9.0
  - @weasel-js/font@1.9.0
  - @weasel-js/geom@1.9.0

## 1.8.1

### Patch Changes

- Updated dependencies [75dd38d]
- Updated dependencies [e07c4ca]
- Updated dependencies [934f195]
- Updated dependencies [7e72192]
- Updated dependencies [bf522cf]
- Updated dependencies [f9ebc47]
- Updated dependencies [06e5299]
- Updated dependencies [c49c9e0]
- Updated dependencies [2123049]
  - @weasel-js/theme@1.8.1
  - @weasel-js/core@1.8.1
  - @weasel-js/geom@1.8.1
  - @weasel-js/loupe@1.8.1
  - @weasel-js/font@1.8.1
  - @weasel-js/paint@1.8.1

## 1.8.0

### Patch Changes

- b68a0e7: `--wzl-fg-muted` and `--wzl-fg-subtle` are now a step down from the text color in effect rather than fixed grays: `rgb(from currentColor r g b / 0.7)` and `/ 0.54` in dark mode, `/ 0.78` and `/ 0.64` in light. Muted text on an accent fill, a raised row, or a sunken rail follows the text beside it instead of landing on a gray picked for the default surface, and muted text nested in muted text no longer compounds. Under `--wzl-fg` both steps clear WCAG 4.5:1 on every neutral surface in both modes; dark-mode subtle text previously did not.
  
  In a property other than `color` the step is taken from the element's own `color`. `Checkbox`, `SwatchGrid`, `PatternPicker`, and `Disclosure` now inherit their text color so their hover edges and disabled fill step down from it, and `Slider`'s thumb fills from `--wzl-fg` directly. Nested entries in the `PrefsDialog` rail are drawn a step down from the entry they sit under again. labkit's `interstellar` theme drops its fixed-gray pins for both tokens and takes the same rule.
  
  The resolved theme record carries these tokens as CSS, since a canvas has no `currentColor`. New `resolveCurrentColor(value, current)` flattens one to a concrete color; the HUD window's title uses it.
- Updated dependencies [d24f51f]
- Updated dependencies [4db0f2e]
- Updated dependencies [c1aa1f6]
- Updated dependencies [2432ce3]
- Updated dependencies [9b1ff50]
- Updated dependencies [b68a0e7]
  - @weasel-js/core@1.8.0
  - @weasel-js/theme@1.8.0
  - @weasel-js/loupe@1.8.0
  - @weasel-js/font@1.8.0
  - @weasel-js/geom@1.8.0
  - @weasel-js/paint@1.8.0

## 1.7.3

### Patch Changes

- Updated dependencies [b258798]
  - @weasel-js/theme@1.7.3
  - @weasel-js/core@1.7.3
  - @weasel-js/font@1.7.3
  - @weasel-js/geom@1.7.3
  - @weasel-js/loupe@1.7.3
  - @weasel-js/paint@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [06ee1e6]
- Updated dependencies [88e298e]
- Updated dependencies [0756a82]
- Updated dependencies [a6d6ebc]
- Updated dependencies [b18ef4a]
- Updated dependencies [bbf4d3d]
- Updated dependencies [7671813]
  - @weasel-js/core@1.7.2
  - @weasel-js/theme@1.7.2
  - @weasel-js/loupe@1.7.2
  - @weasel-js/font@1.7.2
  - @weasel-js/geom@1.7.2
  - @weasel-js/paint@1.7.2

## 1.7.1

### Patch Changes

- 8635031: Every text tier now places its baseline from the ascent and descent a browser
  sets the face with, and centers the face in its line the way CSS does: half
  the leading above the ascent. A face taller than its line box, such as Papyrus
  at `lineHeight: 1.2`, gets negative leading and overflows the box, which keeps
  its height. Before, a line hung its baseline one ascent below the line top
  with no leading, so glyphs sat half the leading away from where CSS puts
  them: high in a roomy line, low in a tight one, where a tall face overflowed
  only at the bottom.
  
  The ascent rule is `verticalMetricsFromTables` (new, additive, in
  `@weasel-js/font`): `OS/2` typo metrics when the font sets
  `USE_TYPO_METRICS`, otherwise `hhea`. Firefox and every Linux engine follow it;
  Chromium and WebKit on macOS read `hhea` regardless, and the edit overlay's
  measured correction covers the difference there. `gen-font` bakes the result
  into the atlas's `faceMetrics` block as `ascent` / `descent`, the outline
  parser reads the same values (and reports them as `OutlineFace.ascender`), and
  the canvas tier records the browser's own, measured at a 1000px em rather than
  at the 48px bake size. An atlas or custom parser that states no ascent and
  descent keeps the previous placement.
  
  Rendering changes: text in the bundled Inter at `lineHeight: 1.2` moves up by
  0.005 em. Canvas-tier faces move down by half their leading: Georgia by 1.3px
  and Arial by 1.7px at 40px. The committed Inter atlases are rebaked; the PNG is
  byte-identical.
- 40a418d: A bare HUD window whose interior passes (`titlebar: false, interior: 'pass'`) can be moved again: it grows a dotted grip strip across its top, sized by the new `metrics.grip` (14 CSS px by default), and dragging it translates the window. The interior still passes input, and the content rect now starts below the strip.
- 3ba513c: A HUD button's label now sits centered in the button. It used to be placed as though the text's `y` were a baseline, but a text command's `y` is the top of the line, so the label hung from just below center and its descenders reached the bottom edge. The button now centers the laid-out line box in its height, the way a window's title bar already did.
- bfc4b21: `attachHud` reuses a widget's draw commands across repaints until something
  it draws from changes, instead of asking every widget for fresh commands on
  every repaint. A static 10-glyph text widget used to rebuild its command, and so
  re-lay out its glyphs, on every frame.
  
  Additive. A widget opts in with the new `Widget.deps(ctx)`, which works like
  `RenderLayer.deps`: the HUD reuses the previous commands while every entry is
  `Object.is`-equal to the last call's, and also rebuilds when the widget's
  bounds, the theme, the default font, the canvas size or the widget's focus
  change. Every kit widget declares it, invalidated by its own setters and
  pointer state. A hand-written widget without `deps` is drawn on every repaint,
  as before; a widget declaring it must treat the commands it returned as
  immutable. A window's `content` painter is still called on every repaint.
  A text widget that only moved keeps its runs array, so its layout stays cached.
  
  `@weasel-js/core` exports `depsUnchanged`, the comparison `RenderLayer.deps`
  uses.
- bef8aec: HUD widgets take keyboard focus. Additive: a `Hud` now holds one focused
  widget (`focused`, `focus()`, `moveFocus()`, `tabOrder()`, `subscribeFocus()`),
  and a widget opts in with `focusable`, orders itself with `tabOrder`, names
  itself with `accessibleName`, and receives keys through `onKey`, returning
  whether it handled each one. A press on a focusable widget focuses it, a press
  anywhere else blurs, and Tab / Shift+Tab walk the focusable widgets while the
  canvas holds DOM focus. A key the focused widget handles never reaches the
  canvas's key bindings; one it declines falls through to them. Keyboard focus
  paints a ring in `--wzl-focus-ring`, and a polite live region announces the
  focused widget's name. Buttons are focusable by default and press on Enter or
  Space; pass `focusable: false` to opt one out.
- 6fe0a4d: The README now says when HUD text is cheaper than a DOM overlay and when it is not, from a new benchmark (`tests/perf/hud-vs-dom.spec.ts`). Documentation only; no API change.
- 3c1def2: `registerFont` takes a fifth argument, `{ lazy: true }`, which fetches nothing
  until text first lays out in that family — so a scene with no text never
  downloads the atlas. Until the atlas lands, a run set in the family lays out as
  nothing rather than in a fallback face's metrics, and `<SceneCanvas>` repaints
  it when the atlas arrives. The returned promise settles with that load, so it
  never settles for a face no text uses; don't `await` it at startup. New type:
  `RegisterFontOptions`.
  
  A family whose atlas is still fetching, eagerly or lazily, now outranks the
  outline tier and the `'substitute'` fallback while it loads: text waits for the
  real face instead of laying out in another one and reflowing when it arrives.
  The same holds for a registered-but-unloaded exact variant, which is no longer
  faked from a sibling weight in the meantime. `listFonts` and `listFontWeights`
  report lazily registered faces before they load.
  
  `@weasel-js/hud` registers its bundled Inter lazily, so attaching a HUD whose
  widgets draw no text no longer downloads it. `registerDefaultFont`'s promise now
  settles when a widget first lays out text.
- 9cad63b: The text edit overlay now sets its glyphs in the face the canvas draws. A family
  the canvas draws from a baked atlas or from outlines — `sans-serif` registered
  to Inter, say — used to reach the overlay as a bare CSS name, which the browser
  resolved to its own face (Helvetica on macOS), so "Hxgd" at 72px ended 12px
  short of the canvas. New `cssFontFamily(family, variant)` answers the CSS
  `font-family` for whatever the canvas draws: a private `FontFace` built from the
  family's `registerFontOutlines` file, with the family name as fallback. A family
  drawn through the browser (`registerCanvasFont`) comes back unchanged. An atlas
  with no font file cannot give the DOM its face, and says so once in the console;
  register the file it was baked from with `registerFontOutlines`.
  `OutlineFontOptions.cssSrc` names the `@font-face` source where the bytes won't
  do, and `enableLocalFontOutlines` sets it to `local(<PostScript name>)`.
  
  The bundled Inter atlas carries the font's own advances and kerning. It used to
  lay out on whole-pixel advances at its 32px bake size with no kerning at all, so
  "Hxgd" at 72px set 182.25px wide against the 179.44px every browser gives the
  same face, and "AVATAR" 22px wide of it. `gen:font` now writes advances at full
  precision and kerning pairs read from the font's GPOS table, and the atlas is
  rebaked from `inter.ttf`. Text set in it changes width slightly.
  
  Outline faces kern like a browser too. opentype.js skips GPOS extension
  lookups, which is where Inter keeps nearly all its kerning; the outline tier now
  reads pair kerning from GPOS itself.
- 4cb55b7: Text can be set in small caps. `StyledRun` and `TextStyle` take
  `fontVariantCaps: 'normal' | 'small-caps'`. A run overrides the node, and
  `'normal'` on a run turns off small caps it would inherit. Lowercase letters
  are drawn as capitals at a smaller size. The run's `text` is not rewritten, so
  carets, selections and hit tests address what was typed. The small-caps
  reading is applied after `textTransform`, as CSS does it.
  
  This is a synthesis, not the font's `smcp` feature. The small size is the
  face's x-height over its cap height (`smallCapsScaleFor`). A face that states
  neither height gets `SMALL_CAPS_SCALE`, 0.7, which is the factor Chromium and
  WebKit use. `FaceMetrics` gains `xHeight` and `capHeight`, read from `OS/2`
  on both tiers. The bundled Inter atlas carries them now.
  
  `ResolvedRun` gains an optional `sizeMap`, which holds the size each unit of
  its text is drawn at. `fontSize` still sets the line height and the rules, so
  a small-caps word keeps its line and gets one underline. The layout cache keys
  on the size map. The outline-tier size gate reads the run's size, so one word
  is never split across tiers.
  
  The edit overlay sets the lowercase letters of a small-caps run in
  `<span data-small-caps>` pieces. It sizes them at the canvas scale, because a
  browser's own synthesis uses a fixed factor. It re-splits the pieces as you
  type. A plain-text edit now commits the overlay's DOM text instead of
  `innerText`. `innerText` applies `text-transform`, so a node shown in capitals
  committed the capitals as its text. `@weasel-js/svg` writes
  `font-variant="small-caps"`, and `normal` on a tspan, and reads either back.
  
  All of this is additive.
- Updated dependencies [6f59206]
- Updated dependencies [716ea36]
- Updated dependencies [2d7003a]
- Updated dependencies [e17fe2c]
- Updated dependencies [f457e7c]
- Updated dependencies [8635031]
- Updated dependencies [276bad1]
- Updated dependencies [efc5727]
- Updated dependencies [108551d]
- Updated dependencies [a5bc201]
- Updated dependencies [4e18c9f]
- Updated dependencies [112c781]
- Updated dependencies [ac2e76e]
- Updated dependencies [9c164e2]
- Updated dependencies [85d62a7]
- Updated dependencies [dfd926f]
- Updated dependencies [3d80c9f]
- Updated dependencies [a1ecaac]
- Updated dependencies [886fefd]
- Updated dependencies [04b0b96]
- Updated dependencies [e54ff4f]
- Updated dependencies [1291788]
- Updated dependencies [27bcf57]
- Updated dependencies [a7f2103]
- Updated dependencies [edabd62]
- Updated dependencies [7be3713]
- Updated dependencies [b2fd89a]
- Updated dependencies [4212d2d]
- Updated dependencies [12263bc]
- Updated dependencies [b5cc59f]
- Updated dependencies [e2f1968]
- Updated dependencies [1524403]
- Updated dependencies [bfc4b21]
- Updated dependencies [f046160]
- Updated dependencies [9f83b33]
- Updated dependencies [3c1def2]
- Updated dependencies [ae6e8ac]
- Updated dependencies [4b570e5]
- Updated dependencies [251fb64]
- Updated dependencies [9bfdda9]
- Updated dependencies [e775a12]
- Updated dependencies [b554ee0]
- Updated dependencies [702829d]
- Updated dependencies [9cad63b]
- Updated dependencies [b228015]
- Updated dependencies [53cdd41]
- Updated dependencies [33b7ac2]
- Updated dependencies [fa67cbf]
- Updated dependencies [8f68fa8]
- Updated dependencies [25448ee]
- Updated dependencies [88c1ae3]
- Updated dependencies [dcc9834]
- Updated dependencies [365c762]
- Updated dependencies [941e941]
- Updated dependencies [b20df31]
- Updated dependencies [55ef61f]
- Updated dependencies [712de19]
- Updated dependencies [67d95c8]
- Updated dependencies [8a68b6c]
- Updated dependencies [16a0476]
- Updated dependencies [6f03bf7]
- Updated dependencies [72379f6]
- Updated dependencies [7f7d153]
- Updated dependencies [d9cdff1]
- Updated dependencies [63d0ece]
- Updated dependencies [f8bde12]
- Updated dependencies [685a086]
- Updated dependencies [90a4686]
- Updated dependencies [7e08265]
- Updated dependencies [d60a422]
- Updated dependencies [dde2315]
- Updated dependencies [4cb55b7]
- Updated dependencies [fb21799]
- Updated dependencies [fe9a91e]
- Updated dependencies [3a68365]
- Updated dependencies [43ad590]
- Updated dependencies [4cef954]
- Updated dependencies [c4cc60f]
- Updated dependencies [6df279e]
- Updated dependencies [09ff2c1]
- Updated dependencies [637945e]
- Updated dependencies [5308126]
  - @weasel-js/core@1.7.1
  - @weasel-js/geom@1.7.1
  - @weasel-js/font@1.7.1
  - @weasel-js/theme@1.7.1
  - @weasel-js/paint@1.7.1
  - @weasel-js/loupe@1.7.1

## 1.7.0

### Patch Changes

- ca2f45f: Every click-versus-drag decision in the kit now reads one threshold, `DRAG_THRESHOLD_PX` (4 CSS pixels), through `pastDragThreshold`. Both now live in `@weasel-js/gestures`; `@weasel-js/routing` and `@weasel-js/core` re-export them as before. `useDragHandle` starts a drag at 4px instead of past 5px, labkit's `FloatingPanel` and the hud window's content click at 4px instead of 3px, and `startThresholdDrag`, `useReorderDragList` and `Select` default to the constant rather than their own literal 4.
  
  The move action's `dragThresholdPx` option works again: set as `selectTool.move.dragThresholdPx` on `<SceneCanvas>`, it holds the selection in place until the pointer has travelled that far on screen. It has been ignored since the `useMove` hook was removed. It cannot lower the threshold below the dispatcher's.
- Updated dependencies [05da5a4]
- Updated dependencies [b1142a7]
- Updated dependencies [96adc78]
- Updated dependencies [240138b]
- Updated dependencies [21ee45b]
- Updated dependencies [32bb3be]
- Updated dependencies [2e34d59]
- Updated dependencies [32c5fb4]
- Updated dependencies [0047d33]
- Updated dependencies [ad0378f]
- Updated dependencies [da20f95]
- Updated dependencies [b4227b8]
- Updated dependencies [0cecdcf]
- Updated dependencies [7c3cc5d]
- Updated dependencies [722b267]
- Updated dependencies [1eac15b]
- Updated dependencies [52078c5]
- Updated dependencies [197fdf7]
- Updated dependencies [5acf166]
- Updated dependencies [7f7b04f]
- Updated dependencies [fc3de06]
- Updated dependencies [b8f2007]
- Updated dependencies [6357f14]
- Updated dependencies [fd178be]
- Updated dependencies [5201b8e]
- Updated dependencies [bc2a7ef]
- Updated dependencies [6819653]
- Updated dependencies [793987a]
- Updated dependencies [ca2f45f]
- Updated dependencies [082c63f]
- Updated dependencies [242e9f7]
- Updated dependencies [f8f0160]
- Updated dependencies [455e4bc]
- Updated dependencies [a028cc3]
- Updated dependencies
- Updated dependencies [667f14f]
- Updated dependencies [e442bcb]
- Updated dependencies [aad77d3]
- Updated dependencies [8999210]
- Updated dependencies [94cf4cd]
- Updated dependencies [d647c9b]
- Updated dependencies [d7aaeb1]
- Updated dependencies [38f524c]
- Updated dependencies [2336d9c]
- Updated dependencies [71d54e4]
- Updated dependencies [03e9385]
- Updated dependencies [8c1cd8d]
- Updated dependencies [d5a9fbf]
- Updated dependencies [3a20620]
  - @weasel-js/theme@1.7.0
  - @weasel-js/core@1.7.0
  - @weasel-js/geom@1.7.0
  - @weasel-js/paint@1.7.0
  - @weasel-js/font@1.7.0
  - @weasel-js/loupe@1.7.0

## 1.6.1

### Patch Changes

- b209a8e: A feature installs from one entry. `SurfaceContribution` extends `Contribution` with `views` and `attach(api, deps)`, and `Contribution` gains `deps`; `<SceneCanvas ambient>` installs every role an entry declares and removes them with it. `mergeContributions` throws on a duplicate dep name or view id as well as a duplicate entry id.
  
  Bindings can be scoped to views with `opts.views`; a binding that names the view an input landed in outranks bindings that do not. `InvocationCtx.viewId` and `RuleCtx.viewId` carry that view, layer `data.viewId` names the view a draw is for, and the `rootView` dep answers the surface camera from inside a view.
  
  `createMinimapContribution` puts a minimap inside a canvas, with a linked crosshair, and `createLinkedCursorContribution` draws the crosshair alone. `<MinimapCanvas>` now runs on a dispatcher, publishes its pointer, and takes an `id`.
  
  Breaking: `PointerContextValue` is a store — `get`, `set`, `subscribe`, `getVersion` — in place of `pointerRef`, and `PointerWorldPos` carries `viewId`. `usePointerPosition()` follows it. `useHud`'s ref is optional; `useHudContribution(hud, options)` attaches the HUD as well as routing its input.
- Updated dependencies [b209a8e]
- Updated dependencies [7683659]
  - @weasel-js/core@1.6.1
  - @weasel-js/loupe@1.6.1
  - @weasel-js/font@1.6.1
  - @weasel-js/geom@1.6.1
  - @weasel-js/paint@1.6.1
  - @weasel-js/theme@1.6.1

## 1.6.0

### Patch Changes

- b1c30bc: The hud `window` takes a `stance` and a `tone`, like the kit's DOM panels, with `setStance` / `setTone` to change them. It draws them in WebGL from the resolved theme: the stance's `--wzl-stance-<stance>-<slot>` values restyle its fill, border and title, and the tone mixes into the fill in oklab. A numeric tone indexes the theme's tone list through the new `HudDrawCtx.toneAt`, which `attachHud` builds from its new `tones` option and `useHud` fills from the app's `<ThemeProvider>`. A widget drawn by hand, as in a test, now needs a `toneAt` in its draw context.
  
  `@weasel-js/theme` adds `resolveStanceSlots`, the stance lookup for a surface drawn without the cascade. `@weasel-js/paint` adds `mixOklab`, which matches CSS `color-mix(in oklab, …)`, alpha included.
- Updated dependencies [16c0da2]
- Updated dependencies [b8ebef6]
- Updated dependencies [90a2d9b]
- Updated dependencies [04ff89b]
- Updated dependencies [c373af4]
- Updated dependencies [bfe6a4f]
- Updated dependencies [1589afd]
- Updated dependencies [6857b4d]
- Updated dependencies [bbaefca]
- Updated dependencies [07b106f]
- Updated dependencies [f04faf6]
- Updated dependencies [0cf6a0d]
- Updated dependencies [a564aea]
- Updated dependencies [811abcd]
- Updated dependencies [7c53d1a]
- Updated dependencies [b1c30bc]
- Updated dependencies [5345efb]
- Updated dependencies [9e77264]
- Updated dependencies [497727a]
- Updated dependencies [5c6072f]
- Updated dependencies [87fd8a8]
- Updated dependencies [9aa63a1]
- Updated dependencies [f3d9d92]
- Updated dependencies [c24d2c7]
- Updated dependencies [6f14f6f]
- Updated dependencies [c1f82e2]
- Updated dependencies [5ad1478]
- Updated dependencies [08b80b8]
- Updated dependencies
- Updated dependencies [97561f1]
- Updated dependencies [89926b5]
- Updated dependencies [6ce2bcb]
- Updated dependencies [959e5e5]
- Updated dependencies [9f86dec]
- Updated dependencies [4074270]
- Updated dependencies [debfd5d]
- Updated dependencies [d975afa]
- Updated dependencies [96a5302]
- Updated dependencies [62d8d7c]
  - @weasel-js/core@1.6.0
  - @weasel-js/theme@1.6.0
  - @weasel-js/paint@1.6.0
  - @weasel-js/loupe@1.6.0
  - @weasel-js/font@1.6.0
  - @weasel-js/geom@1.6.0

## 1.5.2

### Patch Changes

- Updated dependencies [1c695cb]
- Updated dependencies [24a2dae]
- Updated dependencies [564deb4]
- Updated dependencies [8ffd746]
- Updated dependencies [ae2a424]
- Updated dependencies [3978e84]
- Updated dependencies [37e8105]
- Updated dependencies [6d79849]
- Updated dependencies [ad6c351]
- Updated dependencies [8081a6b]
  - @weasel-js/core@1.5.2
  - @weasel-js/geom@1.5.2
  - @weasel-js/font@1.5.2
  - @weasel-js/theme@1.5.2
  - @weasel-js/loupe@1.5.2

## 1.5.1

### Patch Changes

- a39a885: Themes are now authored as layered definitions and built by an engine, published as `@weasel-js/theme/engine`: seeds, generated ramps and scales, semantic rules (a step, an offset from another semantic, the first step that clears a contrast target, a reference), components and pins, any of which can vary by axis. `derive` produces a theme's tokens for one selection with provenance and validation issues, and `bake` folds every selection into a runtime `Theme`. weasel's own theme is `themes/weasel.json`, every value pinned, and emits the same CSS declarations as before. `toDTCG` in `@weasel-js/theme/engine` writes a theme back out as a DTCG document, with aliases written as paths through their type group (`{color.gray-800}`) so DTCG tools resolve them. A pin or component whose whole value is `{seeds.name}` takes that seed's value. labkit's interstellar theme is now `interstellar.theme.json`, a definition extending weasel.
  
  **Breaking.** A theme varies by *axes* rather than modes, and `mode` is one axis:
  
  - `resolveTheme(theme, selection?)` and `applyTheme(el, theme, selection?)` take `{ mode: 'light' }` instead of `'light'`; a missing axis takes its default. `applyTheme` stamps one `data-wzl-<axis>` attribute per axis.
  - `<ThemeProvider selection={{ mode }}>` replaces `mode`, and `useTheme()` returns `selection` instead of `mode`.
  - `Theme` holds `axes` and `tokens` (each token plain or `{ by: 'mode', dark, light }`) instead of `defaultMode`, `tokens` and `modes`. Read an axis default with `themeAxes(theme).mode.default`.
  - `defineTheme` takes `{ name, extends?, axes?, components?, pins? }`, where a pin or component is a value or `{ value, type, alpha, description }` and references are written `{token}` (not `{color.token}`). It throws on a definition with rules; bake those with the engine. `extends` is a `Theme`: passing a definition's name (`'weasel'`) throws and says to pass the `Theme`.
  - A theme that redeclares an axis its parent declares keeps the parent's values: the child's entries for a shared value and the child's default win, and a value only the parent has still resolves through the parent. A DTCG document with only a `dark` mode now resolves `light` from the theme it extends.
  - `THEMES.<name>.modes.<mode>` is now `THEMES.<name>.selections['mode=<mode>']`. `THEME_SOURCES` holds definitions, `BAKED_THEMES` is new, and `TokenInput` and `ThemeSource` are removed.
  - `GeneratedTheme.defaultMode` is replaced by `axes`.
  - `tokens.css`'s `:root` declarations and `TOKEN_MANIFEST`'s rows are in layer order — ramps, scales, semantics, components, then other pins. The values are unchanged, but token browsers list them in the new order.
- Updated dependencies [5769e02]
- Updated dependencies [f644eac]
- Updated dependencies [9becb93]
- Updated dependencies [b984947]
- Updated dependencies [7e9a230]
- Updated dependencies [72fde09]
- Updated dependencies [e9051ac]
- Updated dependencies [626bace]
- Updated dependencies [58ba9de]
- Updated dependencies [f4049be]
- Updated dependencies [432b143]
- Updated dependencies [4f9fd3b]
- Updated dependencies [91973a7]
- Updated dependencies [86be3eb]
- Updated dependencies [51372f1]
- Updated dependencies [2a63f31]
- Updated dependencies [66e0e10]
- Updated dependencies [8b79c20]
- Updated dependencies [b6a5eed]
- Updated dependencies [98ad39c]
- Updated dependencies [67f3867]
- Updated dependencies [f663199]
- Updated dependencies [a80e8db]
- Updated dependencies [a7519a1]
- Updated dependencies [187593e]
- Updated dependencies [08a3aec]
- Updated dependencies [d963d14]
- Updated dependencies [edb825a]
- Updated dependencies [229a16a]
- Updated dependencies [f9feecc]
- Updated dependencies [b981856]
- Updated dependencies [0662a2d]
- Updated dependencies [c0fa540]
- Updated dependencies [21ce23e]
- Updated dependencies [dda4172]
- Updated dependencies [a39a885]
- Updated dependencies [55b5524]
- Updated dependencies [045998f]
- Updated dependencies [56cad3a]
- Updated dependencies [f9f41e2]
- Updated dependencies [fa56d1e]
- Updated dependencies [272ab0d]
- Updated dependencies [ff17dd7]
- Updated dependencies [f2b8d57]
- Updated dependencies [e0799cb]
- Updated dependencies [29f6ed0]
- Updated dependencies [fb6d8e5]
- Updated dependencies [ca7c737]
  - @weasel-js/core@1.5.1
  - @weasel-js/theme@1.5.1
  - @weasel-js/loupe@1.5.1
  - @weasel-js/font@1.5.1
  - @weasel-js/geom@1.5.1

## 1.5.0

### Patch Changes

- efaf707: A loupe can now be edited through. `createLoupe({ views: api, interactive: true })` makes the lens a view on the canvas: a press inside it selects the node it magnifies, and a drag moves that node by the pointer travel divided by the magnification. With `views` alone the lens paints the canvas's own stack but keeps its clicks as an eyedropper; with `source` alone it is the picture it was. A lens given `views` reads back from its canvas's `getSurfaceRect()`, so over a `paintInto` pane it samples that pane without a `region`.
  
  Views gained what that needed. `SceneCanvasApi.addView` declares a `<CanvasView>` from outside React, and its `paint: false` hands the drawing to a host such as a HUD window. `<CanvasView view>` accepts a thunk for a camera derived from the canvas's, and `interactive={false}` makes a view paint-only. A registered layer painted over a view — a HUD window over a panel — now takes presses there instead of the view beneath, and a view no longer hit-tests registered layers it does not paint.
  
  `hud.window({ interior: 'pass' })` gives the interior's input to what it shows while the frame stays chrome.
- c758b4d: The loupe reads the pixels it is aimed at. Two fixes:
  
  - **Its color comes off the frame after the aim.** `loupe.color` and `onColorChange` were read at aim time, which returns the frame before the aim. They now settle on the next frame to land. `pick()` still answers immediately, and now returns `null` if no frame has landed yet. On `@weasel-js/loupe`, a `LoupeSurface` that offers `subscribeFrame` gets this deferred sampling; a surface without it is sampled at aim time, as before.
  - **It works over a pane of a shared canvas.** `CanvasExtensionApi.getSurfaceRect()` returns the rect of `surface` the canvas paints into: the pane's rect under `paintInto`, otherwise the whole canvas. Pass it as `createLoupe`'s new `region` option. The readback then offsets the aim by the pane's origin and stays inside the pane. Before, the loupe over a `paintInto` pane magnified whatever sat at the same offset from the shared canvas's corner.
  
  Anything that implements `CanvasExtensionApi` by hand now has to supply `getSurfaceRect`.
- Updated dependencies [9190fc9]
- Updated dependencies [a2feeb0]
- Updated dependencies [3ecc1be]
- Updated dependencies [dd48085]
- Updated dependencies [35e36b1]
- Updated dependencies [efaf707]
- Updated dependencies [7586835]
- Updated dependencies [6385c68]
- Updated dependencies [2f1ddd0]
- Updated dependencies [ea285a2]
- Updated dependencies [c758b4d]
- Updated dependencies [a41a83a]
- Updated dependencies [794b4ff]
- Updated dependencies [b65f4df]
- Updated dependencies [aa45d32]
- Updated dependencies [90f0bd8]
- Updated dependencies [b5b8b69]
- Updated dependencies [b2f2d45]
- Updated dependencies [6f5ff46]
- Updated dependencies [edd5b39]
- Updated dependencies [2e2041b]
- Updated dependencies [65806bc]
- Updated dependencies [a614be4]
- Updated dependencies [ef60ff6]
- Updated dependencies [269d432]
- Updated dependencies [486f631]
- Updated dependencies [0f374d8]
- Updated dependencies [d25a09d]
- Updated dependencies [deb9e79]
- Updated dependencies [830cf7e]
- Updated dependencies [50d2881]
- Updated dependencies [a5f738a]
- Updated dependencies [ab90aa7]
  - @weasel-js/core@1.5.0
  - @weasel-js/theme@1.5.0
  - @weasel-js/geom@1.5.0
  - @weasel-js/loupe@1.5.0
  - @weasel-js/font@1.5.0

## 1.4.4

### Patch Changes

- Updated dependencies [9ce6f00]
- Updated dependencies [d80a7eb]
- Updated dependencies [6f876a7]
- Updated dependencies [ed400a3]
- Updated dependencies [fc00dae]
- Updated dependencies [730da55]
- Updated dependencies [60ba9d9]
- Updated dependencies [5732951]
- Updated dependencies [2ff4824]
- Updated dependencies [3d89141]
- Updated dependencies [4a128c4]
- Updated dependencies [aee9d92]
- Updated dependencies [c067221]
- Updated dependencies [26d40bf]
- Updated dependencies [b8d2940]
- Updated dependencies [b5e2cd9]
- Updated dependencies [89276ee]
- Updated dependencies [36950d8]
- Updated dependencies [4f8c6b2]
- Updated dependencies [1240956]
  - @weasel-js/core@1.4.4
  - @weasel-js/theme@1.4.4
  - @weasel-js/font@1.4.4
  - @weasel-js/loupe@1.4.4
  - @weasel-js/geom@1.4.4

## 1.4.3

### Patch Changes

- 4e5fd95: A HUD can draw with a family the host already registered, instead of fetching
  its own copy of the same atlas.
  
  Every weasel app registers Inter for its own text; `@weasel-js/hud` registered a
  byte-identical second copy for its widgets. Measured on the demo site: 152,162
  wasted transfer bytes, two wasted requests and a second `createImageBitmap` over
  bytes already in memory.
  
  `attachHud` and `useHud` take `font`:
  
  - a family name — that family, already registered by the host. Nothing is
    fetched.
  - a `{ metricsUrl, atlasUrl }` pair — the HUD's own family, registered from the
    host's copy of the atlas.
  
  Unset, the bundled atlas is fetched as before. The demos and WeaselDraw pass
  `font: 'sans-serif'`; their HUD canvases render pixel-identically with the atlas
  fetch gone.
- Updated dependencies [2de5a37]
- Updated dependencies [10e1ab6]
- Updated dependencies [eb0d6ce]
- Updated dependencies [75969f6]
- Updated dependencies [0d40f94]
- Updated dependencies [713f98a]
- Updated dependencies [85f4a21]
- Updated dependencies [4bb0341]
- Updated dependencies [e0d5580]
- Updated dependencies [edf99d5]
- Updated dependencies [2723cc7]
- Updated dependencies [0ca0aca]
- Updated dependencies [3583ca3]
- Updated dependencies [fc16cac]
- Updated dependencies [6d4bbeb]
- Updated dependencies [995fde2]
- Updated dependencies [6e4fb4d]
- Updated dependencies [b0fba6a]
  - @weasel-js/core@1.4.3
  - @weasel-js/loupe@1.4.3
  - @weasel-js/font@1.4.3
  - @weasel-js/geom@1.4.3
  - @weasel-js/theme@1.4.3

## 1.4.2

### Patch Changes

- Updated dependencies [bfb0595]
- Updated dependencies [3b07b13]
- Updated dependencies [8e9eb1d]
  - @weasel-js/core@1.4.2
  - @weasel-js/loupe@1.4.2
  - @weasel-js/font@1.4.2
  - @weasel-js/geom@1.4.2
  - @weasel-js/theme@1.4.2

## 1.4.1

### Patch Changes

- 88401f7: Read the loupe's magnified pixels on the frame that painted them.
  
  Pixel mode called `gl.readPixels` straight off an aim change. Since the frame loop landed that is a moment with no paint behind it, so the lens showed the scene as it was one frame earlier — visible as a magnifier that lags whatever is being dragged under it.
  
  The readback now happens from a frame subscription instead: an aim marks the lens dirty, and the next landed paint takes the sample. Coalescing is unchanged in effect — a refresh wanted while a bitmap is in flight survives until a frame finds it settled, so a fast drag still reads the aim it ends on.
  
  Breaking for anyone building a `HudHost` by hand: it now requires `subscribeFrame(fn): () => void`, the same contract `CanvasExtensionApi` already exposes. `attachHud` passes the canvas's straight through, so consumers going through `useHud` / `attachHud` need no change. `Hud` gained a `subscribeFrame` of its own, which survives bind and unbind: a subscription taken before the HUD is bound starts firing when it is.
- Updated dependencies [dcef92c]
- Updated dependencies [73039aa]
- Updated dependencies [b91a8dd]
- Updated dependencies [caad52f]
- Updated dependencies [47c75ca]
- Updated dependencies [0b0f13f]
- Updated dependencies [00af9ac]
- Updated dependencies [9b9224c]
  - @weasel-js/core@1.4.1
  - @weasel-js/theme@1.4.1
  - @weasel-js/loupe@1.4.1
  - @weasel-js/font@1.4.1
  - @weasel-js/geom@1.4.1

## 1.4.0

### Patch Changes

- 1214ff5: Split a canvas's paint target from its input target.
  
  `<SceneCanvas paintInto={{ canvas, x, y }} inputElement={el}>` paints into a
  rect of a canvas you own and takes pointer input from an element you own, so N
  canvases share one GL context and one buffer. Each needs its own
  `<WeaselProvider isolate>`.
  
  The ref handle names both elements: `element` is where input, focus and the
  cursor live, and is now typed `HTMLElement` because detached it is not a canvas;
  `surface` is where pixels land. Attached, they are the same `<canvas>` and
  `element` keeps working as before. The HUDs render when detached too, anchored
  to the input box rather than to the shared surface every pane sits in.
  
  Breaking, narrowly: `createLoupe`'s `element` option is now `canvas`, with an
  optional `input` for the element aim is measured against.
  `CanvasExtensionApi.element` no longer satisfies an `HTMLCanvasElement` — read
  `surface` for pixels. And `clientToWorld`'s first parameter widens to
  `HTMLElement`, which stops compiling for a consumer who annotated that parameter
  as `HTMLCanvasElement`; one who let it infer is unaffected.
  
  <!-- bump-approved: minor: maintainer — the labkit annotations arcs 1-4 (a shared drawing surface, a mark store, the overlay, and capture/export) plus this split of a canvas's paint target from its input target, on top of ~30 patch changesets carrying new public surface across core, ui and labkit; called explicitly in conversation on 2026-09-03: "we were going to cut a 1.4.0-pre release" -->
- 0d0c885: Split the loupe's model out of its painter
  
  The loupe was a WebGL widget all the way down: `createLoupe` held both the
  state a magnifier has — where it is aimed, how far it magnifies, whether it is
  showing a re-render or actual pixels, what colour it is over — and the code
  that draws that into a HUD window. None of the first half is about GL, and a
  surface that is not a WebGL canvas could not have any of it.
  
  `@weasel-js/loupe` is the model on its own. It asks a `LoupeSurface` five
  questions — where is the lens, does it cover this point, what colour is here,
  can anyone still see it, and please repaint — and answers with aim, factor,
  mode, colour and picking, including the freeze rule that keeps a stationary
  lens' own borders reachable and the refusal to report a lens' chrome as
  artwork. The pure geometry (`loupeInnerView`, `loupeSourcePoint`) moved with
  it.
  
  `createLoupe`'s API is unchanged; it is now a painter over that model, and
  `@weasel-js/hud` re-exports `loupeInnerView` from its new home. A painter for
  a surface that is not a WebGL canvas no longer has to reimplement a magnifier
  to exist.
- a7fa697: Add an anchored-placement solver and keep HUD windows on their host.
  
  `@weasel-js/geom` gains `placeRect` and `clampRectWithin`. `placeRect` resolves an
  overlay against an anchor: it picks a side, flips to the opposite one when the
  preferred side has no room, and slides along the alignment axis to stay inside a
  boundary. `clampRectWithin` is the containment half on its own — move a rect the
  shortest distance that puts it inside a boundary, keeping its size. Both are pure
  and take an explicit boundary rect, so a boundary that does not start at the
  origin resolves correctly.
  
  A HUD window could previously be dragged fully off its host with no way to
  recover it: `createWindow` clamped size but never position. Move drags and
  `setBounds` now keep the window on the host. Resize drags are deliberately left
  alone, so pulling an edge past the host does not fight the gesture.
  
  `@weasel-js/core` gains `hostAnchorRect`, `hostAnchorCss` and `useHostAnchor`,
  which hold a fixed-position panel against a host element's corner and keep it
  inside the viewport. The corner is an alignment per axis rather than a fixed
  one, and `useHostAnchor` takes a function that resolves the host, so a host held
  in a ref and one found by selector work the same way.
  
  `hostAnchorCss` pins whichever edges the alignment names. That is not cosmetic:
  a panel whose width tracks its content holds the anchored edge still and grows
  away from it, so pinning the wrong edge makes the anchored corner drift on every
  content change.
  
  Four places were carrying their own copy of that anchor math and now share this
  one — `CursorCoordsHud`, `PickHud`, `ModalityHud`, and WeaselDraw's
  `DispatchTracePanel`, which anchors the opposite corner. None of the four
  clamped, so a panel could hang off the edge when the host was scrolled or the
  panel was tall.
- Updated dependencies [eb16573]
- Updated dependencies [72b30cc]
- Updated dependencies [6650d67]
- Updated dependencies [04ea2e8]
- Updated dependencies [b656ebf]
- Updated dependencies [1214ff5]
- Updated dependencies [5295c34]
- Updated dependencies [2fbf611]
- Updated dependencies [36b6ee7]
- Updated dependencies [7a0c568]
- Updated dependencies [0d0c885]
- Updated dependencies [a7fa697]
- Updated dependencies [2272682]
- Updated dependencies [503b56d]
- Updated dependencies [ac2deea]
- Updated dependencies [23ffb2f]
- Updated dependencies [016851c]
- Updated dependencies [c9dd37f]
- Updated dependencies [9a000ea]
- Updated dependencies [016851c]
- Updated dependencies [53ffca9]
- Updated dependencies [8ddec11]
- Updated dependencies [28894b9]
- Updated dependencies [c4ccd0a]
  - @weasel-js/core@1.4.0
  - @weasel-js/theme@1.4.0
  - @weasel-js/loupe@1.4.0
  - @weasel-js/geom@1.4.0
  - @weasel-js/font@1.4.0

## 1.3.0

### Patch Changes

- 52c7b2a: Depend on `font` and `core` as exact peers
  
  `@weasel-js/font` and `@weasel-js/core` keep registries that consumer code
  writes into — registered faces and glyph-ready subscribers in one, content
  handlers and paint kinds and shape painters in the other. Two physical copies
  in a tree are two registries, so a face registered into one while layout
  resolves against the other lays out nothing and the canvas is blank.
  
  Exact sibling pins are what produced the duplicate: a consumer mixing two
  weasel releases left npm no choice but to nest a second copy, silently. As
  peers, the same mix is an `ERESOLVE` at install time. `font` is now a peer of
  `core`, `hud` and `text`; `core` is now a peer of `svg`, joining `d3`, `hud`
  and `ui`, whose `>=` ranges tighten to exact so no version mix resolves by
  accident.
  
  **This can break an install that currently succeeds.** Anyone resolving a
  mixed set of weasel versions by luck now gets an install error instead of a
  blank canvas. That is the point, but it is a break.
  
  `labkit` deliberately keeps `core` as an ordinary dependency: its build aliases
  every core entry point to core's built files and inlines them, so it never
  resolves core at the consumer and has nothing to peer. The flip side is that
  labkit ships its own copy of core's registries, so a consumer using both still
  has two — this change does not address that.
- 20097e6: Declare `sideEffects` on the five packages that were missing it, so bundlers
  can tree-shake unused exports instead of assuming every module does work at
  import time.
  
  `gestures`, `history`, `modes`, and `hud` are `false` — none of them touch a
  global or run anything at module scope. `labkit` is `["*.css"]`, matching
  `ui` and `theme`: its JS is side-effect-free, but a blanket `false` lets a
  bundler drop the `@weasel-js/labkit/styles.css` import a consumer wrote by
  hand, and the page then renders unstyled with no error anywhere.
- c1b8511: **Breaking:** paint leaves `TextStyle`. A text node's color and outline are
  `data.fill` and `data.stroke` — the same two leaves every other node kind
  paints from — and `TextStyle` holds typography only. `TextStyle.fill` and
  `TextStyle.stroke` are gone, with no compatibility read: a document that put
  its color in `style.fill` now renders in the default black rather than
  erroring, so check documents that predate this.
  
  This fixes a real asymmetry rather than only moving fields. `data.stroke`
  already reached text through a fold in the painter, but `data.fill` did not:
  picking a fill color with a text node selected wrote a field nothing read, so
  the canvas did not change. `setFill`, `setFillOpacity`, the opacity scrub and
  the Appearance leaf now all mean the same thing on text as on a rect. The
  duplicate `data.style.fill` control is gone from the text schema with them.
  
  `resolveTextStyle(style, paint)` takes the node's paint as a second argument
  and is what derives the caret and selection colors, so the edit overlay
  matches the glyphs it sits on; `useTextEdit` gained a `getPaint` option for
  the same reason, defaulted by `useSceneTextEdit` from `data.fill` /
  `data.stroke`. `TextPose` gained `fill` / `stroke`, so text drawn through
  `createTextLayer` is painted rather than black. `SvgTextNode` gained the same
  two, and SVG import and export carry text paint there instead of inside the
  style. `StyledRun.fill` and `.stroke` are unchanged and still override the
  node's per range — which is also where a caller with no node at all, a HUD
  widget or a debug overlay, now states its color.
  
  `textCommandFromRuns` is exported from the package root.
- Updated dependencies [9977908]
- Updated dependencies [52c7b2a]
- Updated dependencies [3386d64]
- Updated dependencies [ffafb7d]
- Updated dependencies [ba8b139]
- Updated dependencies [3fb3a46]
- Updated dependencies [67bcb05]
- Updated dependencies [47cbb08]
- Updated dependencies [f43e9c2]
- Updated dependencies [bb27e83]
- Updated dependencies [6a33c3f]
- Updated dependencies [c24e7de]
- Updated dependencies [ce82f4a]
- Updated dependencies [be697dc]
- Updated dependencies [e909a3b]
- Updated dependencies [26bbdcf]
- Updated dependencies [546f67d]
- Updated dependencies [3fb3a46]
- Updated dependencies [ccd51cc]
- Updated dependencies [0769eea]
- Updated dependencies [c534ff5]
- Updated dependencies [3fb3a46]
- Updated dependencies [d9f110e]
- Updated dependencies [0dd35a1]
- Updated dependencies [1a0bea3]
- Updated dependencies [9d95836]
- Updated dependencies [62a3c46]
- Updated dependencies [5f6c28e]
- Updated dependencies [3cd1ee8]
- Updated dependencies [2ea772f]
- Updated dependencies [f77bd95]
- Updated dependencies [2ea772f]
- Updated dependencies [aba8d91]
- Updated dependencies [2ea772f]
- Updated dependencies [3386d64]
- Updated dependencies [68d2651]
- Updated dependencies [3386d64]
- Updated dependencies [c6c499d]
- Updated dependencies [4f1ef0b]
- Updated dependencies [0114abf]
- Updated dependencies [50bc909]
- Updated dependencies [6a06f6d]
- Updated dependencies [a37ee0b]
- Updated dependencies [611b30e]
- Updated dependencies [9ad8cb2]
- Updated dependencies [c1b8511]
- Updated dependencies [d793d3c]
- Updated dependencies [3386d64]
- Updated dependencies [ce2b5c7]
- Updated dependencies [2ea772f]
- Updated dependencies [3fb3a46]
- Updated dependencies [84db1f6]
- Updated dependencies [3386d64]
- Updated dependencies [7a746df]
- Updated dependencies [4f19274]
- Updated dependencies [94f2446]
- Updated dependencies [07fd2de]
- Updated dependencies [81213fc]
- Updated dependencies [2f225d7]
- Updated dependencies [68069dc]
- Updated dependencies [5d0ff9c]
- Updated dependencies [c1b8511]
- Updated dependencies [546f67d]
- Updated dependencies [c2ffa49]
- Updated dependencies [4c097ef]
- Updated dependencies [2b86e00]
- Updated dependencies [d933a89]
- Updated dependencies [bca99e3]
- Updated dependencies [5923c8b]
- Updated dependencies [2ea772f]
- Updated dependencies [2ea772f]
- Updated dependencies [3fb3a46]
  - @weasel-js/font@1.3.0
  - @weasel-js/core@1.3.0
  - @weasel-js/theme@1.3.0

## 1.2.0

### Patch Changes

- daa5ce6: Add a source rect and flip to `ImageDrawCommand`, so one bitmap can be drawn as
  many frames.

  `source` is a sub-rectangle in bitmap pixels; `flipX` / `flipY` mirror the
  sampled region within the destination rect without moving the quad. Both are
  additive and optional — a command that sets neither draws exactly as before.
  Until now a sprite sheet needed a custom `ShaderDrawCommand` to do what is
  arithmetic on the quad's four UV pairs.

  `source` is not range-checked: a rect past the bitmap edge samples outside
  `[0..1]`, which `CLAMP_TO_EDGE` smears. With `sampling: 'linear'` the filter
  also reaches half a texel beyond `source`, so an atlas whose frames touch will
  bleed at the seams — pad frames with a gutter or use `'nearest'`. The renderer
  deliberately does not inset for this, which would make an exact 1:1 blit soft.

  New `frameRect(sheet, index)` and the `SpriteSheet` type turn a uniform grid
  (`frameWidth`, `frameHeight`, `columns`, optional `margin` and `spacing`,
  following the Tiled / Aseprite convention) into that source rect. It is
  row-major from 0 and does not wrap past the last cell — wrapping belongs to the
  animation, since a sheet does not know how many of its cells are filled.

  `@weasel-js/hud`'s image widget takes `source`, `flipX` and `flipY` as options
  and gains `setSource` and `setFlip` to change them in place. `setFlip` merges,
  leaving an omitted axis alone. Without the setters a sprite animation would
  have to dispose and rebuild the widget every frame.

- bab8191: Pick a color by clicking inside the loupe, and stop pixel mode from leaving a
  hole while it waits for its first readback.

  `createLoupe` gains `onPick` and `LoupeHandle.pick(p?)`: the color the lens is
  showing at a point, read off the framebuffer the same way the aim-point readout
  is. It maps the lens point back through the magnification — `loupeSourcePoint`
  inverts `loupeInnerView` — so picking near the edge of a 16× lens picks the
  pixel it draws there, not the one under the click. Where the color goes is the
  consumer's; WeaselDraw sends it to the focused swatch and the selection.

  A pick declines when the mapped point lands under the window itself, which can
  happen with the aim close alongside the frame: the framebuffer holds the window
  too, and reading there would report chrome as artwork.

  Telling that click from the drag is `WindowOptions.onContentClick`, new on the
  window widget — a press and release in the interior that never travelled more
  than a few pixels. A bare window's interior is also its move handle, so the two
  had to be separable before the loupe could take clicks at all.

  Pixel mode now paints the backdrop in every frame rather than only once a
  bitmap exists. Before the first readback settles — and whenever one comes back
  transparent — the lens had been painting nothing at all, which reads on screen
  as a window with the unmagnified canvas showing through it.

  - @weasel-js/font@1.2.0
  - @weasel-js/theme@1.2.0

## 1.1.0

### Patch Changes

- Updated dependencies [2d30a32]
  - @weasel-js/theme@1.1.0
  - @weasel-js/font@1.1.0

## 1.0.4

### Patch Changes

- 27b8e69: Correctness and keyboard fixes across `@weasel-js/ui` and `@weasel-js/hud`

  `Select` and `ComboBox` converted a controlled `selectedKey={null}` to
  `undefined`, which is React Aria's signal for _uncontrolled_. Clearing a
  selection therefore left the old value on screen and logged a
  controlled-to-uncontrolled warning. `SelectionPanel` hits this on every mixed
  enum property. Both now pass `null` through.

  `DataGrid`'s reorder hook measured rows against the wrapper `<div>`, whose only
  child is the `<table>`, so every drop reported the same index. The ref moves to
  `<tbody>`. Sortable headers become real buttons carrying `aria-sort`, and the
  drop indicator is a class on the target row rather than a hard-coded 28px
  offset.

  `useReorderDragList` treated the first locked row as a ceiling for the whole
  list, so a row _below_ a locked one could be dropped above it. A drop is now
  clamped to the run between the nearest locked rows either side of the grabbed
  row, and a multi-selection drops the members that sit past the wall.

  `Slider` ignored `constraint: 'ordered'` on the keyboard path — End sent a
  thumb straight past its neighbor. It also left its `document` listeners
  attached after `pointercancel` and after unmounting mid-drag, so a thumb kept
  tracking a released pointer, and a press did not focus the thumb the arrow keys
  are bound to.

  `BandEditor` had the same drag-teardown gap. Its `x` / `Delete` merge fired
  from anything inside a band — including typing `x` in a consumer's input and
  pressing Cmd+X — and its seams ignored Home/End.

  `GradientHandles` committed the mount-time handle position when a handle was
  clicked without moving, and committed the abandoned position on
  `pointercancel`. A press that never moves now writes nothing, a cancel restores
  the live preview, and the handles respond to the arrow keys. Their `role`
  drops from `slider`, which requires an `aria-valuenow` a 2-D position does not
  have, to `button`.

  `CurveEditor`'s `endpoints="pinned-both"` snapped an endpoint to the range
  corner on the first drag instead of holding it still.

  Every overlay the package renders into a portal — `ComboBox`, `Callout`,
  `Tooltip`, `Dialog`, alongside the `Select` popover that already did — carries
  `data-weasel-overlay`, the marker consumers use to ask whether focus left their
  component.

  In `@weasel-js/hud`: detaching left the hovered widget believing the pointer
  was still over it, and `hovermove` fired only on entry, so its `x`/`y` froze
  for the rest of the hover. The six widget factories ignored the detached-HUD
  guard `add()` enforces. `Widget` gains an optional `disposed` flag, which lets
  a loupe whose window is removed through the HUD stop reading pixels back and
  release its listener; `aimAt` after `dispose` is now a no-op.

- Updated dependencies [d36953e]
  - @weasel-js/font@1.0.4
  - @weasel-js/theme@1.0.4

## 1.0.3

### Patch Changes

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

- Updated dependencies [5d25a40]
- Updated dependencies [514c34a]
  - @weasel-js/font@1.0.3
  - @weasel-js/theme@1.0.3

## 1.0.2

### Patch Changes

- 5fea43d: Five unrelated small fixes.

  A tapered stroke with `align: 'inner'` or `'outer'` on a polygon path painted
  at half its requested widths. That alignment renders by tessellating at twice
  the width and stencilling half away, and the doubling reached `stroke.width`
  but not `vertexWidths`. The doubled array is memoized per source array, since
  the ribbon cache compares it by reference.

  An image insert previews the decoded bitmap inside the drag bounds instead of
  committing on release with no preview at all. It falls back to the bare
  outline until the image decodes, and `useImageTool({ preview: 'outline' })`
  opts out of the bitmap entirely.

  A HUD widget that claims the pointer reports a `'pointer'` cursor without
  implementing anything — hovering one while a drawing tool was active used to
  keep showing that tool's cursor. The rule is keyed on the `claims` every
  widget already declares, so it covers consumer-authored widgets too;
  decoration claims nothing and the hit walk descends past it. A widget's own
  `cursorAt` still wins, and `button` takes a `cursor` option that feeds it.

  `composeAffordanceLayer`'s `hitTest` returns a `LayerHit`, carrying the hit
  region's declared cursor and claim instead of dropping them. `AffordanceRegion`
  gains optional `strength` / `claimedKinds` to declare that claim.

  `ToolPalette` uses the shared `useRovingTabIndex` rather than its own container
  handler, so arrow keys skip tools that are ineligible in the current mode and
  the tab stop no longer sits on one. `ToolButton` takes an `onKeyDown`.

- 24daa08: Five unrelated backlog fixes.

  The specificity tuple's `phase` dimension is graded rather than binary: an
  atom scores 2 when both its channel and its lifecycle state are concrete, 1
  when one axis is wildcarded, and 0 for `*:*`, which matches everything an
  undeclared phase would have matched. An atom list takes the minimum, since
  `matchPhase` is a union. No existing binding reorders — the four ambient
  actions hold at 1, and the polygon and star tools' `phase: 'engaged'` wheel
  bindings rise to 2, widening a gap they already won.

  The loupe's pixel mode no longer drops the end of a fast drag: a readback
  requested while `createImageBitmap` is in flight is remembered and re-run when
  that one settles, instead of being discarded.

  SVG unpack applies the fit-clamp to text on both axes. `fontSize` now scales
  with the file, and a text node's box width is estimated from its longest line
  instead of inheriting the parser's unbounded-width wrap sentinel — which,
  folded into the union AABB, had been clamping any external SVG containing
  text down to a speck. That sentinel is now the exported `UNBOUNDED_TEXT_WIDTH`
  rather than a bare `99999`, so a consumer reading `SvgTextNode.width` can tell
  a measurement from a placeholder.

  The debug overlay takes per-feature line widths and dashes through
  `DebugConfig.strokes`, alongside the colors `DebugConfig.theme` already
  carried. Defaults are unchanged.

  A `.dfont` face declines the outline tier by name. Datafork TrueType holds its
  sfnt tables inside a Macintosh resource map, which is still not unpacked, but
  it is now recognized before parsing and reported as itself rather than dying
  on an unrecognized-signature message that never says which format it saw.

- Updated dependencies [24daa08]
  - @weasel-js/font@1.0.2
  - @weasel-js/theme@1.0.2

## 1.0.1

### Patch Changes

- @weasel-js/font@1.0.1
- @weasel-js/theme@1.0.1

## 1.0.0

### Major Changes

- 43482ce: A registry entry declares what it contributes and when it is eligible.

  `Contribution` is the entry type: `bindings`, `actions`, an `overlay`, a
  `presentation`, each optional and independent. `Tool<TScratch>` is now the
  **focus-declaring case** of one — it keeps only what a mode the user switches
  into needs (`initScratch`, the lifecycle hooks, the preview hooks, a `cursor`
  closing over its own scratch). An entry that only routes input declares only
  bindings and actions, which is what `@weasel-js/hud` always was.

  `Eligibility` is a set of conditions rather than one value, because one entry
  holds several: the hand tool is palette-selectable _and_ space-held. `focus`,
  `offhand: HotkeyTrigger`, `always`, `claimed`, plus `capabilities` as a modality
  filter — `@weasel-js/modes` now reads its tags from there. The scope tier a
  binding matches at is derived from whichever condition is live, ordered to match
  the dispatcher's existing hotkey > active > ambient walk. Nothing about that
  walk changed; what changed is that an entry lands in a tier because of what it
  declares about itself rather than which argument a consumer passed it in.

  `useContributions` is the assembly point, and `useTools` is a shim over it with
  its shape unchanged.

  **Breaking — `@weasel-js/hud`:** `createHudTool` / `useHudTool` are now
  `createHudContribution` / `useHudContribution`, with no alias. The old names were
  half of the same misstatement as the `as unknown as Tool<null>` cast they
  required; keeping them would preserve exactly what this corrects.

  **Breaking — `DispatcherContext.ambientToolIds` is removed.** A host driving the
  dispatcher directly declares `eligibility: { always: true }` on always-on entries
  instead. `useTools` consumers are unaffected; the shim sets it.

  **Behavior — a declared held-key trigger now wires itself.** `ToolDef.hotkey` was
  read by the inspector and wired nothing; the engagement lived in a host-side
  registration keyed by tool id (`BUILTIN_OFFHAND_ACTIONS`, now gone). Assembly
  registers the consolidated `tool.offhand` action from the declarations, so a tool
  that wants space declares it — `useHandTool` does. A host that also registered
  `tool.offhand` by hand should stop.

  **Behavior — `useTools` returns shallow copies** for ambient entries and
  `hotkey`-declaring tools, since it adds the declaration they were missing.
  Registry tools from `defineTool` are returned unchanged.

  **Behavior — route-conflict reporting now also sees action `defaultBinding`s.**
  The dispatcher always matched against them; the reporter never saw them, so a
  tool binding colliding with an action default went unreported. It no longer does.
  Dispatch is unchanged.

  Also added: `mergeContributions(...bundles)`, which concatenates and throws on a
  duplicate id rather than silently dropping one — the recorded plugin/bundling v1,
  whose deferral condition was "≥2 plugin-shaped features in flight."

  **Not done, so the seam is stated rather than implied:**
  `EligibilityState.heldTriggers` exists and `liveScope` honors it, but nothing
  populates it. `tool.offhand`'s invoker still reports engagement by pushing a tool
  _id_, which `engagedIds` reads, so the declaration registers the binding while
  the id carries the tier. Retiring that means changing `tool.offhand`'s contract.

### Minor Changes

- 8853e73: Affordance hits are claims, and an exclusive claim outranks the scope tier.

  `AffordanceHit` gains `strength`, and `owner` naming what produced the hit. Kit
  chrome claims `'shared'`, which is what it always did: compete on scope and
  specificity. Registered layers, whose hits previously flattened to a bare kind
  string and a payload, now return a `LayerHit` that can also carry `cursor` and
  `strength`, so a consumer's own chrome says the things kit chrome already said
  through `AffordanceRegion`. `owner` is groundwork — nothing binds on it yet, and
  today only diagnostics read it; target it with `kindOf` or `affordance:<kind>`.

  **Behavior change.** When a press carries an exclusive claim, only bindings
  whose `target` consults the affordance — a `kindOf` predicate, or the
  `affordance:<kind>` string form — are candidates. Scope ordering applies within
  that filtered set, unchanged. Body-class targets (`'empty'`, `'selected-body'`,
  `'unselected-body'`) and `kind:` targets resolve from the body classification
  and never see the affordance, so they no longer win presses on chrome floating
  over the body they name.

  This is the dispatcher rule the previous release's changeset said was the real
  fix. `select`'s marquee no longer needs its hand-written predicate declining
  chrome affordances, and it is deleted; `rect`, `ellipse`, `polygon`, `star`,
  `hand`, `pen` and `lasso` keep their bare `{ kind: 'drag' }` bindings and stop
  swallowing drags on HUD chrome anyway, which is the point — seven copies of a
  predicate was the alternative. (`select`'s _click_ binding keeps a predicate of
  its own, for an unrelated reason: resize and rotate bind only drag, so a click
  exactly on a handle would otherwise clear the selection.)

  The filter is hard: if an exclusive claim leaves nothing eligible, the press
  does nothing. A dev-only warning names the owner the first time that happens for
  each owner, because the failure is otherwise silent.

  **What a claim does not reach.** Only gestures that carry an affordance are
  filtered, and keyboard events never do. Which pointer-family gestures carry one
  is settled by the per-kind claim work later in this release — see "A widget
  declares which gestures it consumes." The filter outranks hotkey scope as well
  as active scope, so holding space to pan no longer pans while the pointer is
  over HUD chrome.

  `@weasel-js/hud` claims exclusively, and `Widget` gains `cursorAt(x, y)`, which
  resolves a cursor per point rather than from hover state; `hud.window()`
  implements it, so hovering a resize band shows `nwse-resize` instead of the
  active tool's cursor. A widget can also stay transparent to input — `rect`,
  `text`, `label` and `image` are decoration — so a backdrop widget no longer
  eats presses meant for the canvas or for widgets beneath it. That occlusion
  predates this release, but an exclusive claim would have widened it from "HUD
  elements occlude each other" to "HUD elements kill every tool underneath."

  `WindowWidget.cursor` is removed. Nothing read it; `cursorAt` replaces it.

- 40dd97d: A widget declares which gestures it consumes, and a claim bars only those.

  A HUD widget could be pressed, dragged and hovered and nothing else. The gap
  was in the dispatcher: `affordanceAt` ran on `pointerdown` and hover only, so
  `doubleclick`, `contextmenu` and `wheel` carried no affordance and no binding
  could gate on one. All four now do — `doubleclick` replays it from its press,
  `contextmenu` classifies its own position (a secondary button never reaches
  `onPointerDown`, so there is nothing to replay from) and gains world
  coordinates it never carried, and `wheel` classifies the point under the
  cursor. The immediate-invoker param bag, which forwarded position for `click`
  and `pointerdown` only, now covers `contextmenu`, `longpress` and the
  affordance on all four.

  **Behavior change, and the reason for the rest of this entry.** An exclusive
  claim previously meant _this pixel is mine_. Under that rule, giving `wheel` an
  affordance would have killed scroll-to-zoom over every floating panel. It now
  means _these gestures are mine_: `LayerHit` and `AffordanceHit` gain
  `claimedKinds`, a set over the new `ClaimableGesture` union (`'pointer'` —
  covering `pointerDown` / `click` / `drag`, one press protocol — plus
  `'doubleClick'`, `'contextMenu'`, `'longPress'`, `'wheel'`). Omitting it bars
  everything, which is what an exclusive claim did before.

  `Widget.claims` is that set. Absent means every kind but `wheel`, so
  right-clicking or double-clicking HUD chrome stops acting on the scene
  underneath while scroll-to-zoom over a panel is unchanged; a widget that wants
  the wheel asks for it. `claims: []` is decoration and replaces `claimsPointer`,
  which is removed. `HudPointerEvent` gains `doubleclick`, `contextmenu`,
  `longpress` and `wheel` arms.

  `PointerClaim` and `onPointer`'s return type are removed. The return was
  discarded at every call site, and it cannot be made live: the claim filter runs
  at match time, before any widget is consulted, so there is no later moment at
  which returning `'pass'` could restore a binding the filter already dropped.

  **Two matcher fixes this depends on.** `doubleClick` and `contextMenu` passed
  the DOM target to `matchTarget` where `click`, `drag` and `longPress` pass the
  affordance; a `kindOf` predicate on either kind therefore received an element
  no predicate in the kit expects. They now match the others. And the kit's body
  predicates — `isBody`, `isSelectedBody`, `isUnselectedBody`, `isEmpty` — carry
  `readsAffordance: false`, which `targetConsultsAffordance` honors. Each has a
  `kindOf` but reads only `bodyTarget`, so the filter inferred that they consult
  the hit and let them survive a claim; with `doubleclick` now carrying one,
  `enterPathEdit`'s `kindOf: isBody` would otherwise have entered path-edit mode
  on a double-click over chrome.

  `WheelSpec` gains `target`, and `wheel` gains a route-grammar target slot —
  a wheel binding could not gate on anything at all before.

- 531150f: A loupe, and the window primitive it needed.

  `hud.window()` is a draggable, resizable frame drawn in WebGL over the canvas —
  titlebar, eight resize bands, close box. It paints no interior. Interiors come
  from a new optional `content` painter on `Widget`, which `attachHud` draws
  beneath every widget frame in the same layer, clipped to `contentRect`. That
  painter receives `HudContentCtx`, carrying the scene data and view the hud layer
  was already handed; `HudDrawCtx` stays data-free, so widgets remain renderable
  headlessly. Painter commands are in absolute canvas coordinates — the group
  carries a clip, not a transform.

  `createLoupe()` is the first consumer: a window whose interior shows either the
  scene re-rendered through a magnified inner view, or the actual framebuffer read
  back and magnified 1:1. Both modes exist because neither answers both questions
  honestly — a re-render is crisp at any magnification but its antialiased edge
  colors are not the colors on screen, so the hex readout samples the framebuffer
  in either mode. The frame stays parked and the pointer aims it; content freezes
  while the pointer is over the window, which is what keeps the borders reachable.
  Aiming uses its own `pointermove` listener rather than hud hover, because hud
  hover comes from the layer's `onUncapturedMove` and stops during a captured drag
  — exactly when a magnifier is most wanted.

  Also fixed in the HUD: `hud.drag` pumped **world** coordinates into widgets
  while `hud.press` sent screen coordinates, because the dispatcher builds
  move/end contexts with an empty dep bag and the `view` lookup silently fell
  through. Invisible at zoom 1, and a window that jumped and tracked backwards at
  any other zoom. The drag action now captures its deps at gesture start.

  `ImageDrawCommand` gains `sampling: 'linear' | 'nearest'`, applied per draw at
  bind time rather than at upload, since `GLImageCache` keys textures by bitmap
  identity. Without `nearest`, magnifying a framebuffer readback comes back
  blurred, which defeats the readback.

  **Behavior change in `@weasel-js/core`:** the select tool's area-select drag now
  declines presses that a registered layer's hit-test claimed. It bound
  `{ kind: 'drag', target: 'empty' }`, and the string form of `target` resolves
  from the body only — chrome floating over empty canvas read as empty canvas, so
  area-select swallowed drags on HUD widgets. The adjacent `clearSelection` click
  binding already had the correct shape. Other tools that bind a bare
  `{ kind: 'drag' }` still have this hole.

- 6855465: Themes are values you can define, extend, and apply.

  `defineTheme` / `resolveTheme` / `applyTheme` / `loadDTCG`, plus a React
  binding at `@weasel-js/theme/react`. A theme extends the built-in one by
  default, so a partial theme can't be incomplete; overriding a primitive
  rebases every alias that references it. `applyTheme` stamps data attributes
  and adopts a rule block rather than writing inline properties, so the cascade
  still does the work and per-subtree overrides are just a different theme name.

  The WebGL HUD no longer reads CSS custom properties through
  `getComputedStyle`. It receives the same resolved record the stylesheet was
  built from, which also makes headless rendering themeable for the first time.
  `readTokens` and `ResolvedTokens` are gone from `@weasel-js/hud`; use
  `ResolvedTheme` and pass a theme to `attach`.

  The sixteen deprecated `--wzl-*` aliases are removed (264 call sites migrated).
  Three were never aliases and became real semantics: `--wzl-fg-inverse`,
  `--wzl-surface-hover`, `--wzl-surface-pressed`.

### Patch Changes

- Updated dependencies [5debfac]
- Updated dependencies [6855465]
  - @weasel-js/theme@1.0.0
  - @weasel-js/font@1.0.0

## 0.8.0

### Patch Changes

- Updated dependencies [0d5cdc4]
- Updated dependencies [e264d62]
  - @weasel-js/theme@0.8.0
  - @weasel-js/font@0.8.0

## 0.7.2

### Patch Changes

- 8bc719a: Every package now declares `engines.node: ">=22"`, up from `">=20"`. Node 20
  reached end of life on 2026-04-30, so the old floor advertised support for a
  runtime that no longer receives security patches — a claim in each published
  tarball that had quietly stopped being true. `@weasel-js/labkit` had no `engines`
  field at all and now matches its siblings.

  Nothing in the kit required a Node 20 feature, so this changes what is promised
  rather than what runs. CI tests both ends of the range: the 22 floor and the 24
  Active LTS the release and docs workflows build on.

- Updated dependencies [8bc719a]
  - @weasel-js/font@0.7.2
  - @weasel-js/theme@0.7.2

## 0.7.1

### Patch Changes

- Updated dependencies [6af4806]
- Updated dependencies [a3af158]
  - @weasel-js/font@0.7.1
  - @weasel-js/theme@0.7.1

## 0.7.0

### Minor Changes

- d3e5597: Extract the MSDF glyph tier into a new `@weasel-js/font` package: font
  registry, atlas parsing, glyph layout, runtime rasterization, and the SDF
  text shader source. `@weasel-js/core` depends on it; `registerFont` is still
  re-exported from `@weasel-js/core/renderer`, so existing call sites keep
  working.

  Unregistered font families now render in the default family with a one-time
  warning instead of rendering nothing. Configure with
  `setFontFallbackPolicy('substitute' | 'canvas' | 'none')` — `'none'`
  restores the previous hard-miss behavior, and `'canvas'` rasterizes the real
  typeface at runtime when the browser has it. A family the `'canvas'` policy
  enrolled for itself stops being canvas-served once the policy changes; one
  you name with `registerCanvasFont` is served under every policy, and
  `isCanvasFont` reports that distinction — it answers "will the dynamic tier
  serve this family right now", so an auto-enrolled family reads `false` under
  `'substitute'` and `'none'`. The default
  family may be a canvas-registered family, and when it cannot serve the
  request either, the resulting blank text is reported with its own warning
  naming the default family rather than failing silently. Requesting the
  default family itself also warns — whether it is registered at a variant it
  can't serve, or `setDefaultFontFamily` named a family that was never
  registered at all; either way there is nothing left to fall back to. An app
  that has registered no fonts and set no default stays silent, since that is
  not a misconfiguration.

  `ResolveResult.substituted` reports the substitution structurally, and
  `ResolveResult.resolved` now
  carries the matched `family` alongside `weight` and `style` — the full atlas
  identity to pass to `getFont` / `textureCacheKey`.

  Adds `listFonts()` for enumerating registered families.

### Patch Changes

- Updated dependencies [d3e5597]
- Updated dependencies [a925117]
- Updated dependencies [eeae450]
  - @weasel-js/font@0.7.0
  - @weasel-js/theme@0.7.0

## 0.6.0

### Patch Changes

- @weasel-js/theme@0.6.0

## 0.5.1

### Patch Changes

- 5a741be: Ship the TypeScript declarations that `ui` and `hud` already advertised.

  `@weasel-js/ui@0.5.0` and `@weasel-js/hud@0.5.0` were published with no `.d.ts`
  files at all, while their `exports` maps pointed `types` at `./dist/index.d.ts`.
  Consumers got an implicitly-`any` module.

  Both packages build as `vite build && tsc -p tsconfig.build.json`. Vite's
  `emptyOutDir` deletes the declarations the previous run emitted, but tsc's
  `--incremental` state (inherited from the repo root) still recorded them as
  emitted, and plain `--incremental` compares input signatures without checking
  whether the outputs are still on disk. So every build after the first emitted
  nothing and exited 0. A cold CI checkout only ever builds once, which is why
  this never went red. Their declaration builds are no longer incremental.

  Two gates now cover the class rather than the instance: `npm run check:manifests`
  refuses to publish a package whose `exports`/`types` map names a file that
  `npm pack` would not include, and the consumer smoke test type-imports both
  packages so a missing declaration surfaces as TS7016.

  - @weasel-js/theme@0.5.1

## 0.5.0

### Patch Changes

- @weasel-js/theme@0.5.0
