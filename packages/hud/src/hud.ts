import { tabBefore, tabSort, tabStep } from '@weasel-js/ui-input';
import { type FocusScope, type FocusScopeOptions } from '@weasel-js/ui-logic';
import { createEmitter } from '@weasel-js/registry';
import { isFocusable, type Widget } from './widget';
import { createFocusState } from './focusState';
import { canvasBinding, type HudHost } from './host';
import { createRect, type RectOptions, type RectWidget } from './widgets/rect';
import { createText, type TextOptions, type TextWidget } from './widgets/text';
import { createImage, type ImageOptions, type ImageWidget } from './widgets/image';
import { createLabel, type LabelOptions, type LabelWidget } from './widgets/label';
import { createButton, type ButtonOptions, type ButtonWidget } from './widgets/button';
import { createWindow, type WindowOptions, type WindowWidget } from './widgets/window/window';
import { createList, type ListOptions, type ListWidget } from './widgets/list/list';

/** How a focus change came about: whether the focused widget shows its ring, and whether a pointer press made it. */
export interface HudFocusOptions extends FocusScopeOptions {
  /** A pointer press focused the widget, ahead of the press; passed on as `onFocusChange`'s `how.pointer`. Default
   *  false. */
  readonly pointer?: boolean;
}

/** How {@link Hud.moveFocus} steps. */
export interface HudMoveOptions extends FocusScopeOptions {
  /** The widget to step from in place of the focused one: one that lost focus by being hidden still has its place in
   *  the tab order. One that is not on the HUD counts as none. */
  readonly from?: Widget;
}

/**
 * A HUD: an ordered set of widgets drawn in screen space over the canvas, and
 * the factories that create them. The factory methods (`rect`, `text`, …) also
 * add the widget and wire its mutations to a redraw; the package's internal
 * `createRect`-style factories do neither, leaving redraw scheduling to the caller.
 *
 * A HUD holds no GL state of its own. It becomes visible by binding to a host
 * — normally through `attachHud`.
 *
 * Its keyboard focus is a headless `FocusScope` over its widgets, the contract a DOM subtree's focus answers too.
 */
export interface Hud extends FocusScope<Widget> {
  /** Add `widget` on top of the others. A widget already in the HUD stays where it is. */
  add(widget: Widget): void;
  remove(widget: Widget): void;
  widgets(): readonly Widget[];
  /** Ask the bound host to paint again. A no-op while unbound. */
  requestRedraw(): void;
  bind(host: HudHost): void;
  /** Let the host go, blurring first: focus belongs to the keyboard of the canvas the HUD was on. Nothing that hears
   *  the blur can focus a widget; once unbound, focus can be given again. */
  unbind(): void;
  /** Run `fn` after every paint the host lands. Survives bind/unbind: a
   *  subscription taken before the HUD is bound starts firing when it is.
   *  Returns an unsubscribe. */
  subscribeFrame(fn: () => void): () => void;
  /** True after bind() and before unbind(). */
  readonly attached: boolean;
  /** A client point in the space the widgets are laid out in, as the host it is bound to measures it: the point
   *  as given while unbound, or bound to a host that does not say. Null where the host maps it nowhere. */
  toCanvas(client: { x: number; y: number }): { x: number; y: number } | null;
  /** The size of the space the widgets are laid out in, from the host; zero while unbound, or bound to a host
   *  that does not say. */
  canvasSize(): { width: number; height: number };
  /** The window the canvas the HUD is bound to is in, where its DOM events arrive: an iframe's or a popout's own;
   *  null while unbound, or bound to a host that does not say. */
  canvasWindow(): Window | null;
  /** The widget holding keyboard focus, or null. One per HUD. */
  readonly focused: Widget | null;
  /** Focus `widget`, or blur with `null`. Returns whether `widget` now holds
   *  focus: false when it is not in this HUD or cannot take focus
   *  (see `isFocusable`), or the bound canvas excludes the HUD layer. In those cases focus is unchanged. Also false when
   *  what heard the change moved focus on. */
  focus(widget: Widget | null, options?: HudFocusOptions): boolean;
  /** Move focus one Tab step, and return the widget that holds it once done, or null where focus left the HUD. */
  moveFocus(direction: 'next' | 'prev', options?: HudMoveOptions): Widget | null;
  /** The widgets Tab visits, in order: those declaring `tabOrder` first,
   *  ascending, then the rest in the order they were added. */
  tabOrder(): Widget[];
  /** Create a rect widget, add it to the HUD, and wire onChange → requestRedraw. */
  rect(opts: RectOptions): RectWidget;
  /** Create a text widget, add it to the HUD, and wire onChange → requestRedraw. */
  text(opts: TextOptions): TextWidget;
  /** Create an image widget, add it to the HUD, and wire onChange → requestRedraw. */
  image(opts: ImageOptions): ImageWidget;
  /** Create a label widget, add it to the HUD, and wire onChange → requestRedraw. */
  label(opts: LabelOptions): LabelWidget;
  /** Create a button widget, add it to the HUD, and wire onChange → requestRedraw. */
  button(opts: ButtonOptions): ButtonWidget;
  /** Create a window widget, add it to the HUD, and wire onChange → requestRedraw. */
  window(opts: WindowOptions): WindowWidget;
  /** Create a list widget, add it to the HUD, and wire onChange → requestRedraw. */
  list(opts: ListOptions): ListWidget;
}

/** Create an empty, unbound HUD. */
export function createHud(): Hud {
  const list: Widget[] = [];
  const removing = new Set<Widget>();
  let host: HudHost | null = null;
  const frameSubs = createEmitter();
  let hostFrameSub: (() => void) | null = null;

  const canTakeFocus = () => !leaving && (!host || canvasBinding.get(host)?.painted() !== false);
  const requestRedraw = () => { host?.requestRedraw(); };

  const focus = createFocusState(requestRedraw);
  // Set while an unbind blurs, when nothing takes focus.
  let leaving = false;

  const tabOrder = (): Widget[] => tabSort(list.filter(isFocusable), (w) => w.tabOrder);
  const inTabOrder = tabBefore<Widget>((w) => w.tabOrder, (a, b) => list.indexOf(a) < list.indexOf(b));

  /** Every path that takes a widget out of the list, so a focused one is
   *  always blurred on the way out. */
  const drop = (w: Widget): boolean => {
    const i = list.indexOf(w);
    if (i === -1) return false;
    list.splice(i, 1);
    if (focus.focused === w) focus.set(null, false);
    return true;
  };

  // One subscription on the host fans out to all of ours, so a subscriber
  // taken while unbound is not lost and bind/unbind stays cheap.
  const attachFrames = () => {
    if (hostFrameSub || !host || frameSubs.size === 0) return;
    hostFrameSub = host.subscribeFrame(frameSubs.emit);
  };

  /** A factory method: `create` with redraws and removal wired in, its widget added to the HUD. */
  const factory = <O, W extends Widget>(
    create: (opts: O & { onChange: () => void; removeFromHud: () => void }) => W,
  ) => (opts: O): W => {
    let w: W | null = null;
    w = create({ ...opts, onChange: () => requestRedraw(), removeFromHud: () => { if (w && drop(w)) requestRedraw(); } });
    push(w);
    return w;
  };

  /** Every path that puts a widget in the list. An unbound HUD keeps what it is given and shows it on its next
   *  bind, whether or not it was bound before: StrictMode unbinds and rebinds around a child's effect. */
  const push = (widget: Widget): void => {
    if (!removing.has(widget) && !list.includes(widget)) { list.push(widget); requestRedraw(); }
  };

  return {
    get attached() { return host !== null; },
    toCanvas: (client) => (host?.toCanvas ? host.toCanvas(client) : { x: client.x, y: client.y }),
    canvasSize: () => host?.size?.() ?? { width: 0, height: 0 },
    canvasWindow: () => host?.window?.() ?? null,
    add(widget) { push(widget); },
    remove(widget) {
      if (removing.has(widget)) return;
      removing.add(widget);
      try {
        if (!drop(widget)) return;
        try { widget.dispose(); } catch (e) {
          console.error('weasel-hud: widget.dispose threw', e);
        }
      } finally {
        removing.delete(widget);
      }
      requestRedraw();
    },
    widgets() { return list; },
    get focused() { return focus.focused; },
    get focusVisible() { return focus.visible; },
    focus(widget, options) {
      if (widget === null) { focus.set(null, false); return false; }
      if (!canTakeFocus() || !list.includes(widget) || !isFocusable(widget)) return false;
      focus.set(widget, options?.visible ?? false, { pointer: options?.pointer });
      return focus.focused === widget;
    },
    moveFocus(direction, options) {
      if (!canTakeFocus()) return null;
      // A focused widget hidden since it took focus is out of the order; it steps from its place in it.
      const from = options?.from ? (list.includes(options.from) ? options.from : null) : focus.focused;
      const next = tabStep(tabOrder(), from, direction, inTabOrder);
      focus.set(next, options?.visible ?? true, { step: direction });
      return focus.focused;
    },
    tabOrder,
    subscribeFocus: focus.subscribe,
    requestRedraw,
    bind(h) {
      if (host) throw new Error('weasel-hud: HUD is already bound to a host.');
      host = h;
      attachFrames();
      if (list.length > 0) requestRedraw();
    },
    unbind() {
      if (!host || leaving) return;
      leaving = true;
      const release = canvasBinding.get(host)?.release;
      try {
        focus.set(null, false);
      } finally {
        try {
          hostFrameSub?.();
        } finally {
          hostFrameSub = null;
          try { release?.(); } finally {
            host = null;
            leaving = false;
          }
        }
      }
    },
    subscribeFrame(fn) {
      const off = frameSubs.subscribe(fn);
      attachFrames();
      return () => {
        off();
        if (frameSubs.size === 0) { hostFrameSub?.(); hostFrameSub = null; }
      };
    },
    rect: factory(createRect),
    text: factory(createText),
    image: factory(createImage),
    label: factory(createLabel),
    button: factory(createButton),
    window: factory(createWindow),
    list: factory(createList),
  };
}
