---
packages: [hud]
---

# 11.6 Widgets on the canvas

A **HUD** is an ordered list of widgets drawn in screen space over a canvas: rectangles, text, images, buttons,
lists, and windows, each a plain object that paints itself as draw commands and answers a hit test. The HUD paints
them into one screen-space render layer and takes the input that lands on them before whatever tool is active
gets it. Widgets are drawn by the canvas's WebGL2 renderer, not the DOM, so they move on the same frame as the
scene under them; the DOM is used only for keyboard focus, the accessibility mirror, and an input method's text.

| Import | Needs | Carries |
|---|---|---|
| `@weasel-js/hud` | WebGL2 and a browser. `@weasel-js/core` and `@weasel-js/font` are required peers; its own code imports no React, but it imports core's root, which needs React. | `createHud`, `attachHud`, `createHudContribution`, `HUD_AFFORDANCE_KIND`; the `Widget` contract and its event types; `DEFAULT_WIDGET_CLAIMS`, `claimsOf`, `isFocusable`; the widget option and handle types; `hudButton`, `hudItemList`, `hudMeasureEnv`; `DEFAULT_WINDOW_METRICS`, `cursorForZone`; `attachMenuHost`, `createMenuWidget`, `textWidth`, `DEFAULT_MENU_PALETTE`; `glyphCommands`, `iconCommands`, `boxShadowCommands`; `DEFAULT_FONT_FAMILY`, `registerDefaultFont`; `createLoupe`, and `loupeInnerView` re-exported from `@weasel-js/loupe`. |
| `@weasel-js/hud/react` | React (`>=18`), a required peer. | `useHud`, `useHudContribution`, `useLoupe`, `loupePrefsSchema`, `loupeControlsSchema`, `useThemeUiFont`, `uiFontFamily`. |

The package is tier `plugin`, and its manifest declares `needs: ["webgl2"]`.

Neighbors: contributions in general, and the `claimed` eligibility a HUD's entry uses, are
[§5.13](../05-input/13-contributions.md); exclusive claims and how they bar other bindings are
[§5.6](../05-input/06-the-dispatcher.md#claims); render layers, [§4.5](../04-drawing/05-render-layers-and-slots.md);
the renderer, [§4.2](../04-drawing/02-the-renderer.md). Declaring and opening menus is
[§5.21](../05-input/21-menus-on-a-canvas.md) and the menu model [§11.5](05-menus.md); the loupe's model and sampling
are [§11.8](08-the-loupe.md). Text layout is [§7.2](../07-text/02-layout-and-paint.md) and
fonts and atlases [§7.3](../07-text/03-fonts.md). The resolved theme widgets draw with is
[§11.3](03-themes.md#reaching-the-canvas). The headless measure-and-draw contract, presses, and focus scopes the
widgets are built on are [§11.2](02-headless-behavior.md).

## A HUD

### `Hud`

`createHud()` returns an empty, unbound `Hud`. It holds no GL state; it becomes visible by binding to a host.
`Hud` extends `@weasel-js/ui-logic`'s `FocusScope<Widget>` ([§11.2](02-headless-behavior.md#focus-scopes)).

| Member | Signature | Rule |
|---|---|---|
| `rect`, `text`, `image`, `label`, `button`, `window`, `list` | `(opts) => XWidget` | Create the widget, add it on top, and wire its setters to `requestRedraw`. Its `dispose()` takes it off the HUD. |
| `add(widget)` | `(Widget) => void` | Add a widget made elsewhere on top. One already in the HUD stays where it is. |
| `remove(widget)` | `(Widget) => void` | Take it off, blur it if focused, and call its `dispose`; a throw from `dispose` is logged, not raised. |
| `widgets()` | `() => readonly Widget[]` | Bottom to top. |
| `requestRedraw()` | `() => void` | Ask the host to paint. A no-op while unbound. |
| `bind(host)`, `unbind()` | `(HudHost) => void`, `() => void` | `bind` throws if the HUD is already bound. Widgets added while unbound show on the next bind. |
| `attached` | `boolean` | True between `bind` and `unbind`. |
| `subscribeFrame(fn)` | `(() => void) => () => void` | Run `fn` after every paint the host lands. Survives `unbind`: a subscription taken while unbound fires once bound. |
| `toCanvas(client)` | `({ x, y }) => { x, y }` | A client point in the HUD's space, as the host maps it; the point as given while unbound or when the host does not say. |
| `canvasSize()` | `() => { width, height }` | From the host; zero while unbound or when the host does not say. |
| `canvasWindow()` | `() => Window | null` | The window the canvas is in (an iframe's or a popout's own); `null` while unbound. |
| `focused`, `focusVisible` | `Widget | null`, `boolean` | One focused widget per HUD; whether it shows its ring, as `:focus-visible` does. |
| `focus(widget, options?)` | `(Widget | null, HudFocusOptions) => boolean` | False, focus unchanged, for a widget not in this HUD or not `isFocusable`. `options.visible` defaults to `false`. |
| `moveFocus(direction, options?)` | `('next' | 'prev', HudFocusOptions) => Widget | null` | One Tab step; `visible` defaults to `true`. |
| `tabOrder()` | `() => Widget[]` | Focusable widgets declaring `tabOrder` first, ascending, then the rest in the order they were added. |
| `subscribeFocus(fn)` | `((Widget | null) => void) => () => void` | Hears each focus change. A listener that moves focus mid-report keeps the older report from reaching the rest. |

`HudHost` is what `bind` takes: `requestRedraw()` and `subscribeFrame(fn)`, required, and `toCanvas(client)`,
`size()`, and `window()`, optional. `subscribeFrame` runs on the frame that painted, so chrome that reads pixels
back samples there. A host bound by hand gets redraw requests and frames, never a render layer.

### Installing it

| Function | Signature | Rule |
|---|---|---|
| `createHudContribution(hud?, options?)` | `(Hud, AttachHudOptions) => SurfaceContribution` | The HUD as one canvas entry, id `'weasel-hud'`, eligibility `{ claimed: true }`. Given a HUD, its `attach` binds it to the canvas it is installed on. Without one it routes input only, for HUDs attached another way, and one instance serves any number of them. |
| `attachHud(api, hud, options?)` | `(CanvasExtensionApi, Hud, AttachHudOptions) => () => void` | Registers the layer, routes pointer input and focus, registers the font, and binds the HUD. Returns the detach. Throws if the HUD is already attached: a HUD belongs to one canvas at a time. |

`AttachHudOptions`, all optional:

| Option | Type | Default |
|---|---|---|
| `theme` | `ResolvedTheme` | The built-in theme's default mode. Pass `useTheme().resolved` to follow a live theme. |
| `tints` | `ColorSourceContext` | The built-in theme and its tint list, resolved against `theme`. What a widget's color sources resolve against. |
| `font` | `string | FontAtlasUrls` | The bundled atlas, fetched and registered. A family name is one the host registered, and nothing is fetched. A `{ metricsUrl, atlasUrl }` pair registers the HUD's family from the host's copy. |
| `direction` | `InlineDirection` | The canvas element's own computed `direction`, read each time the canvas draws. Under `'rtl'` a button, a list row, and a menu line start at the right, and a menu opens leftward and swaps its left and right arrow keys. |

Detaching sends the hovered widget its `hoverleave`, blurs the focused widget, and unbinds; the widgets
stay in the HUD. In React, `useHud` and `useHudContribution` install it ([below](#react)).

### Fonts

Text a widget draws without naming a family is set in `DEFAULT_FONT_FAMILY`, `'weasel-hud-default'`: the bundled
Inter atlas. `registerDefaultFont(urls?: FontAtlasUrls): Promise<void>` registers it lazily: it is fetched the first
time a widget lays out text, which lays out as nothing until then, and the canvas repaints when it lands.
`attachHud` calls it unless `font` names a family. The family is one per page, shared by every HUD: calling it
again with the same URLs is a no-op, and with other URLs it throws, fetching nothing, so `attachHud` throws too.
Give every HUD the same `font`, or register the other atlas under its own family and pass that name. Atlases and
`registerFont` are [§7.3](../07-text/03-fonts.md#baked-atlases).

### Drawing

The layer `attachHud` registers has id `'weasel-hud'`, label `'HUD'`, and `space: 'screen'`. Its `draw` first calls
every showing widget's optional `layout(dims)`, which settles its geometry for this canvas size (a window pulls itself
back onto a canvas narrowed past it there), so its content and its frame are drawn at the same bounds. Then it makes
three passes:

1. Every showing widget's `content`, each in a group clipped to its `contentRect` (to the inscribed circle for
   `shape: 'round'`), so no window's interior paints over another's frame.
2. Every showing widget's `draw`, bottom to top.
3. The focus ring: when the focused widget shows focus and its `focusRing` is not `false`, a 2 px stroke in
   `--wzl-focus-ring`, 2 px outside its bounds (a circle for a round widget), over every frame.

`HudDrawCtx`, what `draw` is handed, carries no scene data, so a HUD draws the same headlessly:

| Field | Meaning |
|---|---|
| `dims` | Canvas size in CSS px. |
| `defaultFont` | The family text draws in when a widget names none. |
| `tokens` | The `ResolvedTheme`, keyed by custom-property name, supplied rather than read off the DOM. |
| `color(source)` | A `ColorSource` resolved against the theme, tint list, and palette to a hex; `undefined` for one nothing answers. |
| `direction` | Which way the HUD reads. Absent means `'ltr'`. |
| `focusVisible` | Whether the HUD shows focus. Absent means false. |

`HudContentCtx`, what `content` is handed, is the one place a HUD sees the scene: `data`, the outer `view`, `dims`,
`rect` (the content rect), `defaultFont`, `tokens`, and `color`. **A painter's commands are in absolute canvas
coordinates**: the group carries a clip but no transform, so a painter treating `rect`'s origin as (0, 0) draws
nothing.

- **A widget's commands are cached by its `deps`.** Declared, the HUD reuses its last commands while every entry
  is `Object.is`-equal to the last call's and its bounds, focus, theme, colors, font, direction, canvas size, loaded
  faces, and installed shaper and bidi engine are unchanged (so text cut by an estimate is cut again once its face loads),
  the same contract as `RenderLayer.deps`. The commands must then be treated as immutable. Absent, `draw` runs on
  every repaint. Every kit widget declares `deps` as a change counter its setters move.
- **The layer's `deps` hold while every widget would draw what it drew**: the same widgets in the same order, with
  the same `hidden`, bounds, and `deps`, under the same focus, theme, colors, direction, canvas size, faces, and text
  engines. A showing widget with
  no `deps`, or with `content`, changes the layer every frame.

### Hits ahead of the tool

The layer's `hitTest` walks the widgets from the top down. A hidden widget is skipped. A widget whose `passes(x, y)`
is true stops the walk with no hit. A widget claiming no gestures (`claims: []`) is decoration and is skipped. The
first widget whose `hitTest` is true is the **top** widget, which hover and the cursor follow; for each gesture, the
first widget claiming it is that gesture's **claimant**. A gesture the top widget declines goes to a widget beneath
that claims it, or to the scene where none does.

The hit is reported `strength: 'exclusive'` and `floats: true`, its `claimedKinds` the gestures some widget there
claims, its payload a `HudHitPayload` (`widget`, the top widget; `claimants`; `hud`). `<SceneCanvas>` stamps it with
the affordance kind `HUD_AFFORDANCE_KIND`, `'layer:weasel-hud'`. The exclusive claim bars every binding whose
target does not consult the affordance, whatever its tier
([§5.6](../05-input/06-the-dispatcher.md#claims)), and `floats` keeps a binding targeting `THROUGH_CHROME` (the
hand, the eyedropper) from reaching through it. That is how the HUD's ambient bindings beat the active tool.

| `ClaimableGesture` | In `DEFAULT_WIDGET_CLAIMS` |
|---|---|
| `'pointer'`, `'doubleClick'`, `'contextMenu'`, `'longPress'` | Yes |
| `'wheel'`, `'pinch'` | No: the wheel stays with the viewport unless a widget asks for it. |

`claimsOf(w)` is `w.claims ?? DEFAULT_WIDGET_CLAIMS`, read at every hit test. The cursor is `w.cursorAt(x, y)`,
else `'pointer'` when the widget claims `'pointer'`.

Every binding of the entry targets a predicate that matches only a HUD hit whose claimant for that gesture is still
on its HUD, not hidden, and claims it; every binding takes any modifiers (`ANY_MODS`).

| Binding id | Gesture | Action | Sends the widget |
|---|---|---|---|
| `weasel-hud.press` | `pointerDown` | `hud.press` | `down`, at press time, before the dispatcher knows click from drag. |
| `weasel-hud.release` | `click` | `hud.release` | `up` for a press that never crossed the drag threshold. |
| `weasel-hud.drag` | `drag` | `hud.drag` (ongoing) | `move` per frame, then `up`, or `cancel` when the drag is canceled. |
| `weasel-hud.doubleClick` | `doubleClick` | `hud.doubleClick` | `doubleclick` |
| `weasel-hud.contextMenu` | `contextMenu` | `hud.contextMenu` | `contextmenu` |
| `weasel-hud.longPress` | `longPress` | `hud.longPress` | `longpress` |
| `weasel-hud.wheel` | `wheel` | `hud.wheel` | `wheel`, at the wheel's canvas-local point, no view conversion. |

The entry also carries `@weasel-js/loupe`'s `loupe.aim` and `loupe.leave`, which drive each `createLoupe` lens: on
the given HUD, or, without one, on whichever HUD is attached to the canvas the aim is over. The params the HUD's
actions read are typed as `HudPointParams` and `HudWheelParams` in routing's `ActionParamSchema`.

- **Points are converted to screen space** through the `view` dep, which each point action requires. The drag
  captures its deps at start, since the dispatcher's move and end contexts carry none.
- **A widget holds one press at a time.** A second gesture's press on a widget already pressed is turned away, and
  its click or drag drives nothing.
- **A press nobody closes is canceled.** A long-press that spent it, a second finger taking it for a pinch, or a
  pointer the browser canceled sends no `up`; the entry watches the canvas's window and sends `cancel` a task after
  the release or cancel, and on a window blur. A widget hidden before its press ends gets `cancel` rather than `up`.
- **A widget taken off its HUD or disposed hears nothing more** from the pointer.
- **Hover** arrives through the layer's uncaptured moves, so it stops for the length of any drag. The top widget
  gets `hovermove` on every move inside it and `hoverleave` when the pointer leaves it or the canvas.

### Focus and keys

`attachHud` wires focus on the canvas element. A press focuses the widget the press goes to if it is
focusable, without a ring, and otherwise blurs the HUD. Keys are heard on the element, ahead of the dispatcher's
window listener:

- **The focused widget's `onKey` goes first.** Returning `true` `preventDefault`s the key, and the dispatcher skips
  it; `false` lets it fall through to the canvas's bindings as if nothing were focused.
- **A key shows the ring.** Any key on a focused widget but a modifier alone or a Ctrl, Meta, or Alt chord sets
  `focusVisible`.
- **Tab moves through `tabOrder()`.** Forward off the last widget and backward from the canvas itself are the
  browser's; backward off the first widget lands on the canvas.
- **Focus follows the canvas's DOM focus.** The canvas losing it (except to the text input below) blurs the HUD; a
  focused widget that has been hidden or disposed is blurred on the next key or frame.

## The `Widget` contract

A widget is a plain object; nothing registers it.

| Member | Shape | Rule |
|---|---|---|
| `id`, `bounds`, `hidden` | `string`, `WidgetBounds`, `boolean` | `WidgetBounds` is a `Rect` in screen-space CSS px relative to the canvas. |
| `draw(ctx)` | `(HudDrawCtx) => DrawCommand[]` | Required. |
| `hitTest(x, y)` | `(number, number) => boolean` | Required. |
| `onPointer(evt)` | `(HudPointerEvent) => void \| 'pass'` | Required. `'pass'`, read only for a wheel, hands the wheel on to the canvas. |
| `dispose()` | `() => void` | Required; called by `hud.remove`. |
| `deps(ctx)` | `(HudDrawCtx) => readonly unknown[]` | What `draw` reads besides `ctx`, `bounds`, and focus. |
| `content(ctx)`, `contentRect` | `(HudContentCtx) => DrawCommand[]`, `WidgetBounds` | An interior painter; `contentRect` is required with it. |
| `shape` | `'rect' | 'round'` | Default `'rect'`. `'round'` clips content and the focus ring to the inscribed circle. |
| `passes(x, y)` | `(number, number) => boolean` | Covers the point but hands input to what it shows; the walk stops with no hit. |
| `claims` | `readonly ClaimableGesture[]` | Default `DEFAULT_WIDGET_CLAIMS`; `[]` is decoration. May be a getter. |
| `cursorAt(x, y)` | `(number, number) => string` | Resolved per point, not from hover state. |
| `focusable`, `focusRing`, `tabOrder` | `boolean`, `boolean`, `number` | `focusable` default false; `focusRing` default true. `isFocusable(w)` is `focusable` and not hidden and not disposed. |
| `accessibleName`, `accessibleTree` | `string`, `HudAccessibleTree` | What assistive tech hears ([Accessibility](#accessibility)). |
| `textInput` | `HudTextInput` | The edit the widget runs, backed by a hidden input. |
| `onKey(evt)` | `(HudKeyEvent) => boolean` | Keys while focused; `true` for a key handled. |
| `onFocusChange(focused)` | `(boolean) => void` | On gaining and losing focus. |
| `disposed` | `boolean` | Optional, so a hand-written widget stays a plain object; every kit widget reports it. |

`HudPointerEvent` is a union on `type`: `down`, `move`, `up`, `hovermove`, `doubleclick`, `contextmenu`, and
`longpress` carry `x` and `y`; `wheel` adds `deltaX` and `deltaY`; `cancel` and `hoverleave` carry no point. Every
arm has `native: PointerEvent | null`, which is `null` for everything the dispatcher routes, since it hands actions
normalized input; only hover moves carry the real event. `HudKeyEvent` has `type` (`'keydown' | 'keyup'`), `key`,
`code`, the four modifier flags, `repeat`, and `native: KeyboardEvent | null`.

## Widgets

Each kit widget's setters throw once it is disposed (`'weasel-hud: cannot mutate a disposed widget.'`).
`rect`, `image`, and `button` throw for a width or height that is not positive.

| Factory | Draws | Input | Default claims | Focusable |
|---|---|---|---|---|
| `hud.rect` | A filled rectangle. | None. | `[]` | No |
| `hud.text` | One run of text at a point. | None; `hitTest` is always false. | `[]` | No |
| `hud.label` | A text widget with label defaults. | None. | `[]` | No |
| `hud.image` | An `ImageBitmap` stretched into its bounds. | None. | `[]` | No |
| `hud.button` | A rounded box and a centered, ellipsized label, colored by press state. | Press, hover, Enter, Space. | `DEFAULT_WIDGET_CLAIMS` | Yes, by default |
| `hud.list` | A column of rows, scrolled and clipped when taller than its bounds. | Row press, hover, wheel, list keys, typeahead. | Default, plus `'wheel'` while it overflows | When it selects or activates |
| `hud.window` | A frame: titlebar, title, close box, border, resize bands; no interior fill. | Move, resize, close, content click. | `DEFAULT_WIDGET_CLAIMS` | No |

Every options type takes `id`, and `onChange` and `removeFromHud`, which the HUD's factories inject.

### Rect, text, label, and image

| Widget | Options (defaults) | Handle adds |
|---|---|---|
| `RectWidget` | `x`, `y`, `width`, `height`, `fill: string`; `claims` (`[]`; listing some makes it a scrim) | `setBounds`, `setHidden`, `setClaims`, `setFill` |
| `TextWidget` | `x`, `y`, `text`, `fontSize`; `color` (`--wzl-fg`), `fontFamily` (the HUD's default) | `setText`, `setHidden`, `setBounds` |
| `LabelWidget` | As text, without `fontFamily`; `fontSize` (`13`) | `LabelWidget` is `TextWidget`. |
| `ImageWidget` | `x`, `y`, `width`, `height`, `image: ImageBitmap`; `opacity`, `sampling` (`'linear' | 'nearest'`), `source` (a sub-rect in bitmap px), `flipX`, `flipY`, `claims` (`[]`) | `setImage`, `setBounds`, `setHidden`, `setClaims`, `setSource` (`undefined` for the whole bitmap), `setFlip` (merges; an omitted axis keeps its value) |

A text widget's bounds are its point, `fontSize` tall and 0 wide.

### Button

`ButtonOptions`: `x`, `y`, `width`, `height`, `label`, and optionally:

| Option | Default |
|---|---|
| `size` | `'md'`: the type scale, as ui's `Button` takes it (`ButtonSize`). |
| `fill`, `hoverFill`, `pressedFill` | `--wzl-surface-raised`, `--wzl-surface-hover`, `--wzl-surface-pressed`. |
| `textColor` | `--wzl-fg`. |
| `fontSize` | The size's; overrides it as `--wzl-field-font-size` does a DOM button's. |
| `fontFamily` | The HUD's default. |
| `cursor` | `'pointer'`. |
| `focusable` | `true`. |
| `tabOrder` | None. |

The corner radius is `--wzl-button-radius`, else a tenth of the height. `ButtonWidget` adds `setLabel`,
`setBounds`, `setHidden`, and `subscribe(event, handler)`, which reports `ButtonEvent`s (`'press'`, `'hover'`,
`'leave'`) and returns the unsubscribe. Its `accessibleName` is its label.

- **Keys work as a native `<button>`'s.** Enter presses on keydown, each auto-repeat included. Space presses once,
  on keyup, after a keydown this button heard; both halves are claimed, and focus leaving disarms it.
- **A press is `pressStep`'s** ([§11.2](02-headless-behavior.md#presses)): it fires on an `up` inside the bounds.
  A double-click has already fired two presses; the other gestures are claimed only so they do not reach the scene.

### List

`ListOptions`: `x`, `y`, `width`, `rows: readonly HudListRow[]`, and optionally:

| Option | Meaning |
|---|---|
| `height` | Fixes the height. Default: as tall as its rows, measured again when they or the theme change. |
| `empty` | Shown in place of no rows. |
| `selectionMode` | `'single'` or `'multiple'`. The list announces `selected`; what is selected stays with `onActivate`. |
| `onActivate(id, index)` | A row was pressed, or Enter or Space was pressed on it. |
| `accessibleName` | Default `id`. |
| `fontFamily`, `tabOrder` | As a button's. |

A `HudListRow` takes `id` and `label`, plus optional `selected`, `muted` (drawn subtle), and `swatch` (a color square
before the label). Only a swatch reserves space beside the label. The mode is `listMode`'s:
`'grid'` when rows activate without selecting, `'listbox'` when they select, else `'list'`, which takes no focus and
no keys. `ListWidget` adds `setRows`, `setBounds` (a height given fixes it; one left out follows the rows),
`setHidden`, and the readonly `active` (the keyboard's row) and `scrollTop`.

- **Keys are ui's `ItemList`'s:** Up and Down, Home and End, typeahead, and Enter or Space to activate. The
  keyboard's row is scrolled into view. The list draws its own row ring (`focusRing: false`).
- **Rows follow their ids.** `setRows` keeps the active, hovered, and pressed rows on the same row ids.
- **The wheel is the list's only while it overflows**, and then only one that scrolls it: a mostly horizontal wheel, or
  one past the end of the rows, goes on to the canvas.

### Window

`WindowOptions`: `x`, `y`, `width`, `height`, `title`, and optionally:

| Option | Default | Meaning |
|---|---|---|
| `shape` | `'rect'` | `'round'`: a bare circle inscribed in square bounds, resized from its rim, its interior clipped to the circle. A pull on a diagonal of the rim sizes the circle by the mean of the two axes' travel, so moving in along either axis shrinks it. |
| `titlebar` | `true` | `false`: bare, and dragging the interior moves it. |
| `minWidth`, `minHeight` | `80`; titlebar height plus edge plus 40 (a round window: `minWidth`) | Never less than the frame's bands around a 1 px interior, and a titlebar's close box across. A round window's side is the larger of the two when `minHeight` is given. |
| `metrics` | `DEFAULT_WINDOW_METRICS` | A `Partial<WindowMetrics>` merged over it. A titlebar keeps at least 1 px below the `edge` band, and a bare passing window's `grip` reaches `edge` plus the 6.2 px its dots draw, so it always has a move strip. |
| `stance`, `grade`, `emphasis`, `tint` | none | The theme's appearance vocabulary, restyling fill, border, and title as on a DOM panel. |
| `content` | none | The interior painter. |
| `interior` | `'claim'` | `'pass'` gives the interior's input to a view it shows; it is then never a move handle, and a bare window grows a grip strip across its top. |
| `onMove`, `onResize` | none | `(b: WidgetBounds) => void`, as a drag moves it. |
| `onClose` | none | The close box was pressed and released. The window does not hide itself. |
| `onContentClick` | none | `({ x, y })`: a press and release in the interior that never became a drag. |

`DEFAULT_WINDOW_METRICS` is `{ titleH: 24, edge: 6, closeSize: 14, grip: 14 }`, in CSS px. `WindowWidget` adds the
readonly `contentRect` and `moving` (a titlebar or interior drag in progress), and `setBounds`, `setHidden`,
`setTitle`, `setStance`, `setGrade`, `setEmphasis`, and `setTint`.

A point falls in one `WindowZone`: first `'close'`, the part of the close box inside the titlebar (a titled window
only), so the box as drawn always closes; then corners before edges (`'nw'`, `'ne'`, `'sw'`, `'se'`, then `'n'`, `'s'`,
`'w'`, `'e'`, each `edge` px thick), then `'title'` in the titlebar, then `'content'`.
`cursorForZone(zone)` gives `'ns-resize'`, `'ew-resize'`, `'nesw-resize'`, `'nwse-resize'`, `'move'` for the title,
and `'default'` otherwise.

- **A west or north drag holds the opposite edge** at the minimum size rather than walking the window sideways.
- **A move is held on the canvas.** A titlebar drag is clamped inside the canvas, and a draw at a new canvas size
  pulls the window back and reports `onMove`. A north resize stops at the canvas top with the bottom edge held, so
  the titlebar stays in reach; the other edges resize freely past the canvas.
- **`setBounds` ends a drag in flight**, except when called from the window's own `onMove` or `onResize`, where it
  overrides that step (a snap, an aspect lock) and the drag goes on.
- **A canceled drag puts the window back** where it started, and reports it. So does hiding or removing the window
  during one.

### Headless measure and draw

`hudButton` and `hudItemList` implement `@weasel-js/ui-logic`'s `HeadlessComponent` contract that ui's `Button` and
`ItemList` implement in the DOM ([§11.2](02-headless-behavior.md#the-measure-and-draw-contract)), so a host can size
a widget before creating it. Their `measure` is `measureButton` and `measureRowList`; their `draw(state, target)`
returns draw commands. `HudButtonState` is a `ButtonFace<string>` plus `press: PressState`; `HudButtonTarget` is
`bounds`, `ctx`, and the button's color and font options. `HudListState` is `rows`, `empty`, `mode`, `active`,
`hover`, `ring`, and `scrollTop`; `HudListTarget` is `bounds`, `ctx`, and `fontFamily`.

`hudMeasureEnv(ctx, font?, overrides?)` is the `MeasureEnv` they measure with: tokens from `ctx.tokens`, with
`overrides` set over them and `var()` references expanded, and text measured in `font` (default
`ctx.defaultFont`), in `ctx.direction`. The atlas has one weight, so weight is not measured.

### Drawing helpers

| Function | Signature | Returns |
|---|---|---|
| `glyphCommands(glyph, at)` | `(Pick<IconGlyph, 'body'>, GlyphPlacement) => DrawCommand[]` | A glyph's SVG body as commands, scaled from its `ICON_FRAME` square to `at.size` at `at.x`, `at.y`, with `currentColor` drawn as `at.color`. Reads `path`, `rect`, `circle`, `ellipse`, `line`, `polygon`, `polyline`, `g`, and a nested `svg`; skips `defs`, so a `clip-path` into them does not clip. |
| `iconCommands(icons, spec, at)` | `(GlyphSource, IconSpec | undefined, GlyphPlacement) => DrawCommand[]` | An icon spec as `<Icon>` draws it: the subject, and its mark in the corner with the subject erased under it. Nothing when the registry lacks the subject; the subject alone when it lacks the mark. `GlyphSource` is `Pick<IconRegistry, 'get'>`. |
| `boxShadowCommands(b, radius, layers, current, padding?)` | `(WidgetBounds, number, readonly BoxShadow[], string, WidgetBounds) => { under, over }` | A CSS `box-shadow` list cast by a rounded box: `under` goes beneath the face, `over` (the `inset` layers, inside `padding`, default `b`) on top. The first layer is topmost, as in CSS; `current` is what `currentColor` takes. |
| `textWidth(text, fontSize, fontFamily, weight?)` | `(string, number, string, number) => number` | Width as the text command lays it out; `weight` defaults to `400`. A face not loaded yet gives an estimate. |

Icons and the registry are [§11.4](04-icons.md).

## Accessibility

`attachHud` puts three things in the DOM beside the canvas, all visually hidden; no stylesheet ships with the
package.

- **A live region names the focused widget.** A polite, atomic `aria-live` element (`data-weasel-hud="focus"`) holds
  the focused widget's `accessibleName`, read again on each frame so a renamed button is announced.
- **The focused widget's tree is mirrored.** While a widget with an `accessibleTree` holds focus, its tree is built
  as hidden elements, which the canvas owns through `aria-owns` and points into with `aria-activedescendant`. A
  change that only moves the `active` node moves the pointer and leaves the elements in place. On blur the mirror
  is removed and the canvas's own attribute values are put back.
- **A hidden input backs a text edit.** While the focused widget's `textInput.read()` gives an edit, a text input
  (`data-weasel-hud="text-input"`) sits over the caret and takes DOM focus from the canvas, so an input method
  composes into it and its candidate window lands at the caret. It takes focus only from the canvas, never from
  elsewhere on the page.

`HudAccessibleTree` is `read(): HudAccessibleNode` and `subscribe(fn)`. Each node maps to attributes:

| `HudAccessibleNode` field | Written as |
|---|---|
| `role` | `role` |
| `key` | Unique among siblings and stable while it stands for the same thing. Ids are built by position. |
| `label` | `aria-label` on a node with children; text content on a leaf. |
| `description` | `aria-description` |
| `active` | The target of `aria-activedescendant`; at most one per tree. |
| `checked`, `selected`, `multiselectable`, `disabled` | `aria-checked`, `aria-selected`, `aria-multiselectable`, `aria-disabled` |
| `expanded` | `aria-haspopup="menu"` and `aria-expanded` |
| `current` | `aria-current` (`'page'`) |
| `children` | Child elements |

`HudTextInput` is what a widget declares to edit text. Keys still arrive through `onKey`; a printable key the widget
declines, with no Ctrl or Meta, is typed into the edit and kept from the canvas's bindings.

| Member | Rule |
|---|---|
| `read()` | The caret's rect in canvas CSS px and the field's label while an edit runs; `null` between edits. |
| `subscribe(fn)` | Hears each change to `read`. |
| `compose(text)` | The input method's text still being composed; `''` once there is none. |
| `insert(text)` | Text entered without a key: a finished composition, the platform's character picker, a paste with line breaks removed. |
| `selection()`, `cut()` | Optional. What a copy takes, and what a cut takes out; without them a copy or cut takes nothing. |

## Menus and a loupe on the canvas

`attachMenuHost(hud, host, options?)` keeps one `createMenuWidget` widget on the HUD for the menu host's open menu,
added with `hud.add` and focused while open, and returns the detach. The menu widget declares an `accessibleTree` of
`menu` and menu item roles and a `textInput` for its text rows, so it uses everything in the section above. Its
options and dismissal rules are [§5.21](../05-input/21-menus-on-a-canvas.md#drawing-on-the-canvas); how it draws
the model, [§11.5](05-menus.md#the-huds).

`createLoupe(opts: LoupeOptions): LoupeHandle` builds a magnifier on `opts.hud`: a window widget (round and bare by
default; `interior: 'pass'` for an `interactive` lens) whose `content` paints the canvas around an aim point,
enlarged, and, unless `controls` is `false`, widgets for its zoom, mode switch, and pin, added above it. The lens
registers with the HUD so the HUD entry's `loupe.aim` drives it. `dispose` removes the window and controls.
`loupeInnerView` is re-exported from `@weasel-js/loupe`. The loupe's options, modes, sampling, and handle are
[§11.8](08-the-loupe.md).

## HUD or DOM text

No doc comment in the package states a rule. The package README points to a measurement in `tests/perf/README.md`
("HUD text against a DOM overlay"), which priced 10-glyph labels drawn by `attachHud`'s layer against spans in a
transparent DOM layer over the canvas, in Chromium on Apple silicon in October 2026:

| Text | Cheaper |
|---|---|
| About 100 glyphs, any camera | Neither: every difference was under 0.3 ms and inside the spread. |
| Static, fixed camera | The DOM. The renderer walks every unchanged HUD text command each repaint: 1.38 ms a frame on the main thread at 5,000 glyphs against 0.33. |
| Static or changing, the camera only panning | A DOM layer moved as one element. |
| Changing every frame | Tied on the main thread. Counting the renderer's worker pool, the DOM: from 2,500 glyphs up, mostly the HUD's garbage collection. |
| Labels changing, rendered by React | React costs more than plain DOM, and from 2,500 glyphs up on a moving camera more than the HUD. |

The package README still says a readout changing every frame costs the HUD about 1 ms less across all threads from
2,500 glyphs; the later worker-pool census in `tests/perf/README.md` reverses that. HUD text is what a WebGL frame
around it needs: it moves on the canvas's frame, where a DOM border moves on the browser's paint schedule and
separates from GL content by a frame during a resize (the window README's reason its frame is GL).

## React { .react }

| Hook | Signature | Rule |
|---|---|---|
| `useHud(canvasRef?, options?)` | `({ current: CanvasExtensionApi | null }, { font?, direction? }) => Hud` | Returns the HUD at once, unbound, and attaches it in the first commit that finds the ref filled; a different canvas or font re-attaches. Omit the ref when the HUD installs through `useHudContribution`. Detaches on unmount. |
| `useHudContribution(hud?, options?)` | `(Hud, { font?, direction? }) => SurfaceContribution` | `createHudContribution` memoized on the HUD and font, for `<SceneCanvas ambient>`. |
| `useLoupe(ref, hud, source, settings, events)` | `({ current: SceneCanvasApi | null }, Hud, RenderLayer[] | null, LoupeSettings, LoupeEvents) => void` | A loupe kept to `settings`, built in the first commit that finds `ref` filled and rebuilt over a different canvas, HUD, or `shape`. `source` is the layers vector mode paints, or `null` for the canvas's own stack. |
| `useThemeUiFont()` | `() => string` | The theme's `--wzl-font-ui` face, registered as a canvas font, for `useHud(ref, { font })`. |

- **Both HUD hooks follow the app's theme in place**, from `useThemeOptional()`: a mode switch restyles the HUD
  without re-attaching, so focus, an open menu, and a running edit survive it.
- **`direction` is applied in place**, as a theme is; unset, the HUD follows the canvas element's CSS.
- **`font` is compared by value**, so an atlas pair written inline does not re-attach every render. An app that has
  registered a bitmap family should pass it, or the HUD fetches its own copy of the atlas.
- **`useLoupe` reads settings and handlers through refs**: fresh objects each render do not rebuild the lens.
  `visible`, `mode`, and `factor` apply in place.

`uiFontFamily(stack)` is the first family of a CSS font list, unquoted; `'sans-serif'` for none or for a function
such as `var()`. `loupePrefsSchema` is a prefs group holding the loupe's `mode` (default `'vector'`) and `factor`
(default `8`), and `LoupePrefs` its values. `loupeControlsSchema` adds an `on` switch, a read-only `color`, and a
`loupe.copy` button, the rest shown only while `on`. Prefs schemas are
[§12.1](../12-settings/01-schemas.md).

## Read from

`packages/hud/package.json`, `README.md`, and in `packages/hud/src/`, `index.ts`, `hud.ts`, `host.ts`, `attach.ts`,
`widget.ts`, `tool.ts`, `layerDraw.ts`, `layerDeps.ts`, `hover.ts`, `openPresses.ts`, `measureEnv.ts`, `glyph.ts`,
`colors.ts`, `boxShadow.ts`, `actionParamSchema.ts`, `domFocus.ts`, `accessibleMirror.ts`, `textInputHost.ts`,
`fonts/registerDefaultFont.ts`, `widgets/rect.ts`, `text.ts`, `image.ts`, `label.ts`, `button.ts`,
`widgets/list/list.ts`, `drawList.ts`, `listNav.ts`, `widgets/window/README.md`, `window.ts`, `zones.ts`,
`windowLayout.ts`, `windowDrag.ts`, `loupe/createLoupe.ts` (its options and handle), `loupe/loupeRoutes.ts`,
`menu/attachMenuHost.ts` and `menu/textWidth.ts` (their heads), `react/index.ts`, `useHud.ts`, `useLoupe.ts`,
`useThemeUiFont.ts`, and `loupeSchema.ts`; `packages/ui-logic/src/focus.ts` and `rowList.ts` (`listMode`,
`LIST_ROLES`, `RowFace`); `packages/ui-input/src/press.ts` (`isPressKey`); `packages/gestures/src/grammar/gestures.ts`
(`ClaimableGesture`); `packages/loupe/src/actions.ts` (`createLoupeAimActions`); and `tests/perf/README.md` ("HUD
text against a DOM overlay") (2026-12-13).

Not yet covered here, and still to be read from the source: the window frame's drawing and the appearance
vocabulary it reads (`widgets/window/windowFrame.ts`, `windowLook.ts`) and a round window's zones (`roundZones.ts`);
the list's row drawing (`drawList.ts` past its head); and the loupe's controls (`loupe/lensControls.ts`,
`modeSwitch.ts`, `zoomTrack.ts`, `pinHandle.ts`).
